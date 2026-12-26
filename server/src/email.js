import { config } from './config.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatINR(amount) {
  return `₹${Math.round(Number(amount) || 0).toLocaleString('en-IN')}`;
}

function formatHour(hour) {
  const h = Number(hour) % 24;
  if (h === 0) return '12:00 AM';
  if (h === 12) return '12:00 PM';
  return h < 12 ? `${h}:00 AM` : `${h - 12}:00 PM`;
}

function getAppUrl() {
  return config.clientOrigins[0] || 'https://chargebnb.onrender.com';
}

function emailShell({ preheader = '', heading, bodyHtml }) {
  const appUrl = escapeHtml(getAppUrl());
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(heading)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;">
            <tr>
              <td style="background:linear-gradient(135deg,#059669,#0d9488);padding:24px 28px;color:#ffffff;">
                <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;">⚡ ChargeBnB</div>
                <div style="font-size:13px;opacity:0.9;margin-top:4px;">${escapeHtml(heading)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 28px;font-size:14px;line-height:1.55;color:#334155;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;text-align:center;">
                Sent by <a href="${appUrl}" style="color:#059669;text-decoration:none;font-weight:600;">ChargeBnB</a> · Peer-to-Peer Home EV Charging
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendEmail({ to, subject, html, text }) {
  if (!to) return { sent: false, skipped: true, reason: 'missing_recipient' };

  if (!config.resendApiKey) {
    console.log(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'info',
        event: 'email_skipped',
        reason: 'RESEND_API_KEY not configured',
        subject,
      })
    );
    return { sent: false, skipped: true, reason: 'not_configured' };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.emailFrom,
        to: [to],
        subject,
        html,
        text,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error(
        JSON.stringify({
          ts: new Date().toISOString(),
          level: 'error',
          event: 'email_failed',
          status: res.status,
          subject,
          message: data?.message || 'Resend API error',
        })
      );
      return { sent: false, error: data?.message || `HTTP ${res.status}` };
    }

    console.log(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'info',
        event: 'email_sent',
        id: data?.id,
        subject,
      })
    );
    return { sent: true, id: data?.id };
  } catch (err) {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'error',
        event: 'email_error',
        subject,
        message: err?.message,
      })
    );
    return { sent: false, error: err?.message };
  }
}

export async function sendBookingConfirmationEmail(booking) {
  const timeWindow = `${formatHour(booking.startHour)} – ${formatHour(
    Number(booking.startHour) + Number(booking.durationHours)
  )}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    booking.address
  )}&travelmode=driving`;
  const appUrl = getAppUrl();

  const discountRow =
    booking.discount > 0
      ? `<tr><td style="padding:4px 0;color:#059669;">Promo (${escapeHtml(
          booking.promoCode || ''
        )})</td><td align="right" style="padding:4px 0;color:#059669;font-weight:600;">−${formatINR(
          booking.discount
        )}</td></tr>`
      : '';

  const html = emailShell({
    preheader: `Booking ${booking.id} confirmed! Gate PIN: ${booking.gatePin}`,
    heading: `Booking Confirmed · ${booking.id}`,
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(booking.driverName)}</strong>, your EV charging slot is confirmed.</p>

      <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:14px;padding:16px 18px;margin:0 0 18px;text-align:center;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#047857;">Smart Gate PIN</div>
        <div style="font-size:32px;font-weight:900;letter-spacing:0.22em;color:#0f172a;margin:4px 0;">${escapeHtml(
          booking.gatePin
        )}</div>
        <div style="font-size:12px;color:#065f46;">Enter on keypad upon arrival</div>
      </div>

      <table width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;margin:0 0 16px;font-size:13px;">
        <tr><td style="padding:4px 0;color:#64748b;">Charger</td><td align="right" style="padding:4px 0;font-weight:700;color:#0f172a;">${escapeHtml(
          booking.chargerTitle
        )}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">Connector</td><td align="right" style="padding:4px 0;font-weight:600;">${escapeHtml(
          booking.connectorType
        )} · ${escapeHtml(booking.powerKw)} kW</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">Date</td><td align="right" style="padding:4px 0;font-weight:600;">${escapeHtml(
          booking.date
        )}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">Time</td><td align="right" style="padding:4px 0;font-weight:600;">${escapeHtml(
          timeWindow
        )}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">Vehicle</td><td align="right" style="padding:4px 0;font-weight:600;">${escapeHtml(
          booking.vehicleModel
        )}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">Est. Energy</td><td align="right" style="padding:4px 0;font-weight:600;color:#059669;">~${escapeHtml(
          booking.estimatedKwh
        )} kWh</td></tr>
      </table>

      <p style="margin:0 0 8px;"><strong>Exact Address:</strong> ${escapeHtml(booking.address)}</p>
      <p style="margin:0 0 18px;font-size:13px;color:#475569;"><strong>Host instructions:</strong> ${escapeHtml(
        booking.accessInstructions
      )}</p>

      <table width="100%" cellspacing="0" cellpadding="0" style="border-top:1px dashed #cbd5e1;padding-top:12px;margin:0 0 18px;font-size:13px;">
        <tr><td style="padding:4px 0;color:#64748b;">Slot (${formatINR(booking.pricePerHour)} × ${escapeHtml(
      booking.durationHours
    )} hr)</td><td align="right" style="padding:4px 0;">${formatINR(booking.subtotal)}</td></tr>
        ${discountRow}
        <tr><td style="padding:4px 0;color:#64748b;">Platform fee</td><td align="right" style="padding:4px 0;">${formatINR(
          booking.serviceFee
        )}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">GST</td><td align="right" style="padding:4px 0;">${formatINR(
          booking.gst
        )}</td></tr>
        <tr><td style="padding:10px 0 0;border-top:1px solid #e2e8f0;font-size:15px;font-weight:800;color:#0f172a;">Total Paid</td><td align="right" style="padding:10px 0 0;border-top:1px solid #e2e8f0;font-size:15px;font-weight:800;color:#0f172a;">${formatINR(
          booking.total
        )}</td></tr>
      </table>

      <div style="font-size:12px;color:#64748b;margin:0 0 18px;">Transaction: ${escapeHtml(
        booking.transactionId
      )} · ${escapeHtml(booking.paymentMethod)}</div>

      <table role="presentation" cellspacing="0" cellpadding="0">
        <tr>
          <td style="padding-right:10px;">
            <a href="${escapeHtml(
              directionsUrl
            )}" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:11px 18px;border-radius:999px;">Get Directions</a>
          </td>
          <td>
            <a href="${escapeHtml(
              appUrl
            )}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:11px 18px;border-radius:999px;">Open ChargeBnB</a>
          </td>
        </tr>
      </table>
    `,
  });

  const text = `Booking Confirmed (${booking.id})\nGate PIN: ${booking.gatePin}\nCharger: ${booking.chargerTitle}\nDate: ${booking.date} (${timeWindow})\nAddress: ${booking.address}\nTotal Paid: ${formatINR(booking.total)}\nDirections: ${directionsUrl}`;

  return sendEmail({
    to: booking.driverEmail,
    subject: `ChargeBnB Booking Confirmed · ${booking.id} (PIN: ${booking.gatePin})`,
    html,
    text,
  });
}

export async function sendHostReservationEmail({ booking, hostEmail, hostName }) {
  if (!hostEmail) return { sent: false, skipped: true };
  const timeWindow = `${formatHour(booking.startHour)} – ${formatHour(
    Number(booking.startHour) + Number(booking.durationHours)
  )}`;
  const payout = Math.max(0, Number(booking.subtotal) - Number(booking.discount || 0));

  const html = emailShell({
    preheader: `New booking on ${booking.chargerTitle} from ${booking.driverName}`,
    heading: 'New Driver Reservation',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(
        hostName || 'Host'
      )}</strong>, you have a new booking on <strong>${escapeHtml(booking.chargerTitle)}</strong>!</p>
      <table width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;margin:0 0 16px;font-size:13px;">
        <tr><td style="padding:4px 0;color:#64748b;">Booking ID</td><td align="right" style="padding:4px 0;font-weight:700;">${escapeHtml(
          booking.id
        )}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">Driver</td><td align="right" style="padding:4px 0;font-weight:600;">${escapeHtml(
          booking.driverName
        )} (${escapeHtml(booking.vehicleModel)})</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">Date & Time</td><td align="right" style="padding:4px 0;font-weight:600;">${escapeHtml(
          booking.date
        )} · ${escapeHtml(timeWindow)}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">Est. Energy</td><td align="right" style="padding:4px 0;">~${escapeHtml(
          booking.estimatedKwh
        )} kWh</td></tr>
        <tr><td style="padding:8px 0 0;border-top:1px solid #e2e8f0;font-weight:800;color:#059669;">Your Payout</td><td align="right" style="padding:8px 0 0;border-top:1px solid #e2e8f0;font-weight:800;color:#059669;">${formatINR(
          payout
        )}</td></tr>
      </table>
      <a href="${escapeHtml(
        getAppUrl()
      )}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:11px 18px;border-radius:999px;">View Host Dashboard</a>
    `,
  });

  return sendEmail({
    to: hostEmail,
    subject: `New ChargeBnB Booking · ${booking.id} (${formatINR(payout)} payout)`,
    html,
    text: `New booking ${booking.id} on ${booking.chargerTitle} from ${booking.driverName} (${booking.vehicleModel}) on ${booking.date} ${timeWindow}. Payout: ${formatINR(payout)}.`,
  });
}

export async function sendCancellationEmail({ booking, recipientEmail, recipientName }) {
  if (!recipientEmail) return { sent: false, skipped: true };
  const timeWindow = `${formatHour(booking.startHour)} – ${formatHour(
    Number(booking.startHour) + Number(booking.durationHours)
  )}`;

  const html = emailShell({
    preheader: `Booking ${booking.id} has been cancelled`,
    heading: `Booking Cancelled · ${booking.id}`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi <strong>${escapeHtml(recipientName || 'there')}</strong>,</p>
      <p style="margin:0 0 16px;">Booking <strong>${escapeHtml(
        booking.id
      )}</strong> for <strong>${escapeHtml(booking.chargerTitle)}</strong> on <strong>${escapeHtml(
      booking.date
    )} (${escapeHtml(timeWindow)})</strong> has been cancelled. The time slot is now available again.</p>
      <a href="${escapeHtml(
        getAppUrl()
      )}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:11px 18px;border-radius:999px;">Return to ChargeBnB</a>
    `,
  });

  return sendEmail({
    to: recipientEmail,
    subject: `ChargeBnB Booking Cancelled · ${booking.id}`,
    html,
    text: `Booking ${booking.id} for ${booking.chargerTitle} on ${booking.date} (${timeWindow}) has been cancelled.`,
  });
}

export async function sendWelcomeEmail(user) {
  const html = emailShell({
    preheader: 'Welcome to ChargeBnB — find or share nearby EV chargers!',
    heading: `Welcome, ${user.name.split(' ')[0]}!`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Thanks for joining <strong>ChargeBnB</strong>!</p>
      <p style="margin:0 0 16px;">You can now discover nearby home EV chargers, book open time slots with instant smart gate PINs, leave verified reviews, or list your own wallbox to earn extra income.</p>
      <a href="${escapeHtml(
        getAppUrl()
      )}" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:11px 18px;border-radius:999px;">Explore Nearby Chargers</a>
    `,
  });

  return sendEmail({
    to: user.email,
    subject: 'Welcome to ChargeBnB ⚡',
    html,
    text: `Hi ${user.name}, welcome to ChargeBnB! Visit ${getAppUrl()} to explore nearby EV chargers or list yours.`,
  });
}

export async function sendSessionCompletedEmail(booking) {
  const html = emailShell({
    preheader: `Thanks for charging at ${booking.chargerTitle}! Leave a review.`,
    heading: `Charging Session Completed · ${booking.id}`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi <strong>${escapeHtml(booking.driverName)}</strong>,</p>
      <p style="margin:0 0 16px;">Your charging session at <strong>${escapeHtml(
        booking.chargerTitle
      )}</strong> has been marked complete by host <strong>${escapeHtml(
      booking.hostName
    )}</strong>. We hope you had a smooth charge!</p>
      <p style="margin:0 0 18px;font-size:13px;color:#475569;">Please take 15 seconds to rate the charger and help fellow EV drivers.</p>
      <a href="${escapeHtml(
        getAppUrl()
      )}" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:11px 18px;border-radius:999px;">Leave a Review</a>
    `,
  });

  return sendEmail({
    to: booking.driverEmail,
    subject: `Session Complete · Rate ${booking.chargerTitle} (${booking.id})`,
    html,
    text: `Your charging session (${booking.id}) at ${booking.chargerTitle} is complete! Visit ${getAppUrl()} to leave a verified review.`,
  });
}
