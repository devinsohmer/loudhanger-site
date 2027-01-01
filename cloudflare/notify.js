// Emails Devin. Returns true if Cloudflare accepted the message, false if not.
// Never throws, so a mail problem can't lose a visitor's answers.
// Needs loudhanger.com switched on under Email Service > Email Sending.

const TO = 'loudhanger@gmail.com';
const FROM = { email: 'site@loudhanger.com', name: 'Loud Hanger website' };

export async function notify(env, subject, text, replyTo) {
  if (!env.EMAIL) return false;
  try {
    await env.EMAIL.send({
      to: TO,
      from: FROM,
      subject: subject.replace(/[\r\n]+/g, ' ').slice(0, 150),
      text,
      ...(replyTo && { replyTo }),
    });
    return true;
  } catch (e) {
    console.error('Email to Devin failed:', e.code || '', e.message);
    return false;
  }
}
