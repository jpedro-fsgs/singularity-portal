// Tema salvo antes de pintar, para não piscar. Sem escolha salva, segue o sistema.
// Arquivo à parte porque a política de segurança do site (CSP) não aceita script dentro do HTML.
try { const t = localStorage.getItem('sp:tema'); if (t === 'dia' || t === 'noite') document.documentElement.setAttribute('data-theme', t); } catch (e) {}
