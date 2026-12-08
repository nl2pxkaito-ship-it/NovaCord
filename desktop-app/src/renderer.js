const status = document.querySelector('#status')
const login = document.querySelector('#login')
const app = document.querySelector('#app')
const email = document.querySelector('#email')
const password = document.querySelector('#password')
const loginButton = document.querySelector('#loginButton')
const enabled = document.querySelector('#enabled')
const toggle = document.querySelector('#toggle')
const logout = document.querySelector('#logout')

async function refresh() {
  const state = await window.novacordDesktop.status()
  login.style.display = state.authenticated ? 'none' : 'block'
  app.style.display = state.authenticated ? 'block' : 'none'
  enabled.checked = state.enabled
  toggle.textContent = state.running ? 'Arrêter' : 'Démarrer'
  status.textContent = state.status
}

window.novacordDesktop.status().then((state) => {
  login.style.display = state.authenticated ? 'none' : 'block'
  app.style.display = state.authenticated ? 'block' : 'none'
})

loginButton.addEventListener('click', async () => {
  loginButton.disabled = true
  status.textContent = 'Connexion…'
  const result = await window.novacordDesktop.login(email.value.trim(), password.value)
  status.textContent = result.error || result.status
  loginButton.disabled = false
  await refresh()
})

enabled.addEventListener('change', async () => {
  const result = await window.novacordDesktop.setEnabled(enabled.checked)
  status.textContent = result.error || result.status
})

toggle.addEventListener('click', async () => {
  const state = await window.novacordDesktop.status()
  const result = await window.novacordDesktop.toggle(!state.running)
  status.textContent = result.error || result.status
  await refresh()
})

logout.addEventListener('click', async () => {
  await window.novacordDesktop.logout()
  await refresh()
})

void refresh()

window.novacordDesktop.onStatus((message) => {
  status.textContent = message
})
