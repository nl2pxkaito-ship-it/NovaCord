use axum::{
    extract::State,
    http::{header, HeaderMap, Method, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::{
    env,
    net::SocketAddr,
    path::{Path, PathBuf},
    process::Stdio,
    sync::Arc,
    time::Duration,
};
use tokio::{process::Command, time::timeout};
use tower_http::services::{ServeDir, ServeFile};
use uuid::Uuid;

const MAX_SOURCE_LENGTH: usize = 100_000;
const MAX_OUTPUT_LENGTH: usize = 50_000;
const EXECUTION_TIMEOUT_MS: u64 = 750;

#[derive(Clone)]
struct AppState {
    bot_runner_secret: Option<String>,
}
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RunnerRequest {
    bot_id: Option<String>,
    community_id: Option<String>,
    user_uid: Option<String>,
    language: Option<String>,
    source: Option<String>,
    event: Option<Value>,
}

#[derive(Debug, Serialize)]
struct ErrorBody {
    error: &'static str,
}

#[derive(Debug, Serialize)]
struct Resources {
    #[serde(rename = "cpuUsagePct")]
    cpu_usage_pct: f64,
    #[serde(rename = "memoryUsageMb")]
    memory_usage_mb: f64,
}

#[derive(Debug, Serialize)]
struct RunnerResponse {
    status: &'static str,
    result: Option<Value>,
    output: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    resources: Option<Resources>,
}

#[tokio::main]
async fn main() {
    let secret = env::var("BOT_RUNNER_SECRET").ok().filter(|value| !value.is_empty());
    let frontend_dist = env::var("FRONTEND_DIST")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("dist"));
    let state = Arc::new(AppState {
        bot_runner_secret: secret,
    });

    let app = Router::new()
        .route("/health", get(health))
        .route("/api/bot-runner", post(bot_runner))
        .fallback_service(static_files(frontend_dist))
        .with_state(state);

    let port = env::var("PORT")
        .ok()
        .and_then(|value| value.parse::<u16>().ok())
        .unwrap_or(3000);
    let address = SocketAddr::from(([0, 0, 0, 0], port));
    let listener = tokio::net::TcpListener::bind(address).await.unwrap();
    println!("NovaCord Rust server listening on http://{address}");
    axum::serve(listener, app).await.unwrap();
}

async fn health() -> impl IntoResponse {
    ([(header::CACHE_CONTROL, "no-store")], Json(serde_json::json!({
        "status": "ok",
        "runtime": "rust",
    })))
}

fn static_files(dist: PathBuf) -> ServeDir<ServeFile> {
    let index = dist.join("index.html");
    ServeDir::new(dist).fallback(ServeFile::new(index))
}

async fn bot_runner(
    State(state): State<Arc<AppState>>,
    method: Method,
    headers: HeaderMap,
    Json(body): Json<RunnerRequest>,
) -> Response {
    if method != Method::POST {
        return json_status(StatusCode::METHOD_NOT_ALLOWED, "Méthode non autorisée.");
    }

    let Some(secret) = state.bot_runner_secret.as_deref() else {
        return json_status(
            StatusCode::SERVICE_UNAVAILABLE,
            "Runner NovaCord non configuré.",
        );
    };
    let authorization = headers
        .get(header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("");
    if !bearer_matches(authorization, secret) {
        return json_status(StatusCode::UNAUTHORIZED, "Clé runner invalide.");
    }

    if body.bot_id.as_deref().is_none()
        || body.community_id.as_deref().is_none()
        || body.user_uid.as_deref().is_none()
    {
        return json_status(StatusCode::BAD_REQUEST, "Identifiants du bot incomplets.");
    }
    let language = match body.language.as_deref() {
        Some("javascript") | Some("python") => body.language.as_deref().unwrap(),
        _ => return json_status(StatusCode::BAD_REQUEST, "Langage invalide."),
    };
    let Some(source) = body.source.as_deref() else {
        return json_status(StatusCode::BAD_REQUEST, "Code invalide ou trop volumineux.");
    };
    if source.len() > MAX_SOURCE_LENGTH {
        return json_status(StatusCode::BAD_REQUEST, "Code invalide ou trop volumineux.");
    }

    let context = serde_json::json!({
        "botId": body.bot_id,
        "communityId": body.community_id,
        "userUid": body.user_uid,
        "limits": {
            "maxActions": 5,
            "maxOutputLength": 2000,
            "timeoutMs": EXECUTION_TIMEOUT_MS
        }
    });
    let event = body.event.unwrap_or_else(|| serde_json::json!({ "type": "test" }));

    match execute(language, source, &event, &context).await {
        Ok(output) => {
            let serialized = serde_json::to_string(&output).unwrap_or_default();
            if serialized.len() > MAX_OUTPUT_LENGTH {
                return Json(RunnerResponse {
                    status: "error",
                    result: None,
                    output: "La sortie du bot est invalide.".to_string(),
                    resources: None,
                })
                .into_response();
            }

            let mut result = if output.is_object() {
                output.as_object().cloned().unwrap_or_default()
            } else {
                Map::new()
            };
            let messages = result
                .remove("messages")
                .and_then(|value| value.as_array().cloned())
                .unwrap_or_default()
                .into_iter()
                .filter_map(|value| value.as_str().map(str::to_string))
                .take(5)
                .collect::<Vec<_>>();
            result.insert("messages".to_string(), serde_json::json!(messages));
            Json(RunnerResponse {
                status: "ok",
                result: Some(Value::Object(result)),
                output: if messages.is_empty() {
                    "Code exécuté.".to_string()
                } else {
                    format!("{} action(s) générée(s).", messages.len())
                },
                resources: Some(Resources {
                    cpu_usage_pct: 0.0,
                    memory_usage_mb: 0.0,
                }),
            })
            .into_response()
        }
        Err(message) => Json(RunnerResponse {
            status: "error",
            result: None,
            output: message.chars().take(500).collect(),
            resources: None,
        })
        .into_response(),
    }
}

fn bearer_matches(authorization: &str, secret: &str) -> bool {
    let Some(supplied) = authorization.strip_prefix("Bearer ") else {
        return false;
    };
    let supplied = supplied.as_bytes();
    let expected = secret.as_bytes();
    if supplied.len() != expected.len() {
        return false;
    }
    supplied
        .iter()
        .zip(expected)
        .fold(0u8, |difference, (left, right)| difference | (left ^ right))
        == 0
}

fn json_status(status: StatusCode, error: &'static str) -> Response {
    (status, [(header::CACHE_CONTROL, "no-store")], Json(ErrorBody { error })).into_response()
}

async fn execute(
    language: &str,
    source: &str,
    event: &Value,
    context: &Value,
) -> Result<Value, String> {
    let directory = env::temp_dir().join(format!("novacord-{}", Uuid::new_v4()));
    tokio::fs::create_dir_all(&directory).await.map_err(|error| error.to_string())?;
    let source_path = directory.join("source.txt");
    let event_path = directory.join("event.json");
    let context_path = directory.join("context.json");
    tokio::fs::write(&source_path, source).await.map_err(|error| error.to_string())?;
    tokio::fs::write(&event_path, serde_json::to_vec(event).unwrap_or_default())
        .await
        .map_err(|error| error.to_string())?;
    tokio::fs::write(&context_path, serde_json::to_vec(context).unwrap_or_default())
        .await
        .map_err(|error| error.to_string())?;

    let result = if language == "javascript" {
        execute_javascript(&source_path, &event_path, &context_path).await
    } else {
        execute_python(&source_path, &event_path, &context_path).await
    };
    let _ = tokio::fs::remove_dir_all(directory).await;
    result
}

async fn execute_javascript(
    source_path: &Path,
    event_path: &Path,
    context_path: &Path,
) -> Result<Value, String> {
    let wrapper = r#"
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(process.argv[1], 'utf8');
const event = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const context = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const sandbox = { event, context, console: { log(){}, info(){}, warn(){}, error(){} } };
vm.createContext(sandbox);
const script = new vm.Script(`(async () => {\n${source}\nif (typeof handle === 'function') return await handle(event, context); return null;\n})()`);
Promise.resolve(script.runInContext(sandbox, { timeout: 750 })).then((value) => process.stdout.write(JSON.stringify(value))).catch((error) => { process.stderr.write(error instanceof Error ? error.message : String(error)); process.exit(1); });
"#;
    run_process(
        "node",
        vec!["-e".to_string(), wrapper.to_string()],
        vec![
            source_path.display().to_string(),
            event_path.display().to_string(),
            context_path.display().to_string(),
        ],
    )
    .await
}

async fn execute_python(
    source_path: &Path,
    event_path: &Path,
    context_path: &Path,
) -> Result<Value, String> {
    let wrapper = r#"
import json
import sys
with open(sys.argv[1], 'r', encoding='utf-8') as file:
    source = file.read()
with open(sys.argv[2], 'r', encoding='utf-8') as file:
    event = json.load(file)
with open(sys.argv[3], 'r', encoding='utf-8') as file:
    context = json.load(file)
namespace = {'event': event, 'context': context}
exec(compile(source, '<novacord-bot>', 'exec'), namespace)
result = namespace['handle'](event, context) if 'handle' in namespace else None
print(json.dumps(result))
"#;
    let python = if cfg!(windows) { "python" } else { "python3" };
    run_process(
        python,
        vec!["-c".to_string(), wrapper.to_string()],
        vec![
            source_path.display().to_string(),
            event_path.display().to_string(),
            context_path.display().to_string(),
        ],
    )
    .await
}

async fn run_process(
    program: &str,
    before_args: Vec<String>,
    after_args: Vec<String>,
) -> Result<Value, String> {
    let mut command = Command::new(program);
    command
        .args(before_args)
        .args(after_args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);

    let result = timeout(
        Duration::from_millis(EXECUTION_TIMEOUT_MS),
        command.output(),
    )
    .await;
    match result {
        Ok(Ok(output)) if output.status.success() => {
            let text = String::from_utf8(output.stdout).map_err(|_| "Sortie du bot invalide.".to_string())?;
            serde_json::from_str(text.trim()).map_err(|_| "Sortie du bot invalide.".to_string())
        }
        Ok(Ok(output)) => {
            let message = String::from_utf8_lossy(&output.stderr);
            Err(if message.trim().is_empty() {
                "Erreur d’exécution du bot.".to_string()
            } else {
                message.trim().to_string()
            })
        }
        Ok(Err(error)) => Err(format!("Impossible d’exécuter le langage: {error}")),
        Err(_) => Err("Délai d’exécution dépassé (750 ms).".to_string()),
    }
}
