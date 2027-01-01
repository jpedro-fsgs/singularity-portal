// O tema que a pessoa escolheu, antes de pintar, para não piscar. Sem escolha, fica o Noite, que já vem no HTML, seja qual for o do sistema.
// Arquivo à parte porque a política de segurança do site (CSP) não aceita script dentro do HTML.
try { const t = localStorage.getItem('sp:tema'); if (t === 'dia') document.documentElement.setAttribute('data-theme', t); } catch (e) {}
