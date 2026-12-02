export function getAccountStatusLevel(activeWarnings, permanentlySuspended) {
    if (permanentlySuspended || activeWarnings >= 4)
        return 'suspended';
    if (activeWarnings === 3)
        return 'at-risk';
    if (activeWarnings === 2)
        return 'very-limited';
    if (activeWarnings === 1)
        return 'limited';
    return 'good';
}
