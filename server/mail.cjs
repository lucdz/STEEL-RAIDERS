'use strict';

// One message lists every account that uses the address, each with its own link.
// Usernames are limited to letters, digits and underscores, so they need no HTML escaping.
function resetMessage(accounts) {
  const intro = accounts.length > 1 ?
    'Someone asked to reset a password. These Steel Raiders accounts use this email:' :
    'Someone asked to reset the password for your Steel Raiders account.';
  const life = 'Each link works once and expires in 30 minutes.';
  const ignore = 'If this was not you, ignore this email. Nothing will change.';
  return {
    subject: 'Reset your Steel Raiders password',
    text: [intro, ...accounts.map(({ username, url }) => `${username}: ${url}`), life, ignore].join('\n\n'),
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1b1c1f;max-width:520px">
<p>${intro}</p>
${accounts.map(({ username, url }) => `<p><b>${username}</b><br>
<a href="${url}" style="display:inline-block;margin-top:6px;padding:12px 20px;background:#ffc04d;color:#161818;font-weight:bold;text-decoration:none">Choose a new password</a></p>`).join('\n')}
<p>${life}</p><p>${ignore}</p></div>`
  };
}

// Railway blocks SMTP below the Pro plan, so messages go through Brevo's HTTPS API.
// Returns null when no provider is configured.
function createMailer({ local, env = process.env } = {}) {
  const key = env.BREVO_API_KEY, from = env.MAIL_FROM;
  if (key && from) {
    return async (to, { subject, text, html }) => {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: 'Steel Raiders', email: from }, to: [{ email: to }],
          subject, textContent: text, htmlContent: html
        }),
        signal: AbortSignal.timeout(8000)
      });
      await response.body?.cancel();
      if (!response.ok) throw Object.assign(new Error('Mail provider refused the message'), { code: 'MAIL_' + response.status });
    };
  }
  // Links are secrets: print them only on a developer's own machine.
  if (local) return async (to, { subject, text }) => console.log(`[dev mail] ${to} | ${subject}\n${text}\n`);
  return null;
}

module.exports = { createMailer, resetMessage };
