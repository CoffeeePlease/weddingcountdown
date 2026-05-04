// Netlify serverless function: sends an SMS via Twilio when someone submits the form.
// File location in your repo: netlify/functions/send-hype.js

exports.handler = async (event) => {
  // Only accept POST
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid request body' }) };
  }

  const { name, message, password } = body;

  // Basic validation
  if (!name || !message || !password) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Missing required fields' }) };
  }
  if (name.length > 40 || message.length > 280) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Field too long' }) };
  }

  // Password check
  if (password !== process.env.FORM_PASSWORD) {
    return { statusCode: 401, body: JSON.stringify({ error: 'Wrong password' }) };
  }

  // Read Twilio credentials from environment variables
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_FROM_NUMBER;
  const toNumber = process.env.BRIDE_PHONE_NUMBER;

  if (!accountSid || !authToken || !fromNumber || !toNumber) {
    return { statusCode: 500, body: JSON.stringify({ error: 'Server not configured' }) };
  }

  // Build the text message
  const smsBody = `💌 Hype note from ${name}:\n\n${message}`;

  // Call Twilio's REST API directly (no SDK needed)
  const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const params = new URLSearchParams();
  params.append('To', toNumber);
  params.append('From', fromNumber);
  params.append('Body', smsBody);

  const auth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

  try {
    const twilioRes = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    });

    const data = await twilioRes.json();

    if (!twilioRes.ok) {
      console.error('Twilio error:', data);
      return {
        statusCode: 500,
        body: JSON.stringify({ error: 'Failed to send text. Try again later.' })
      };
    }

    return { statusCode: 200, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    console.error('Send failed:', err);
    return { statusCode: 500, body: JSON.stringify({ error: 'Server error' }) };
  }
};
