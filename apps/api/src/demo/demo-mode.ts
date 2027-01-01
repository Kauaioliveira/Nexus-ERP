// Demonstracao publica: qualquer pessoa entra sem cadastro e mexe em dados
// ficticios, apagados e recriados de tempos em tempos (seed-demo --reset).
export const DEMO_ADMIN_EMAIL = 'visitante@portuno.example';
export const DEMO_OPERATOR_EMAIL = 'caixa@portuno.example';

export const isDemoMode = () => process.env.DEMO_MODE === 'true';
