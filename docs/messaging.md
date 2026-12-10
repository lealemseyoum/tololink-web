# Telegram and WhatsApp links

Telegram is the main way many businesses in Addis Ababa reach customers (channels instead of a
website, bots for bookings, groups for buyers), and WhatsApp is close behind. Pages supports
both in four places:

| Where | What the user enters | What the page links to |
|---|---|---|
| **Telegram button** block | what it opens (below) and its fields | `https://t.me/…` |
| **WhatsApp button** block | what it opens (below) and its fields | `https://wa.me/…`, `https://whatsapp.com/channel/…`, `https://chat.whatsapp.com/…` |
| **Contact** block | optional `whatsapp` number and `telegram` username | `https://wa.me/<number>`, `https://t.me/<username>`; also in the vCard (`X-SOCIALPROFILE`) |
| **Social links** block | network `telegram` or `whatsapp` and a URL | the URL, which must be on a Telegram (`t.me`, `telegram.me`) or WhatsApp (`wa.me`, `whatsapp.com`, `chat.whatsapp.com`, `api.whatsapp.com`) host |

The buttons are full-width calls to action. By default (style `colour: brand`) they are filled
in the app's colour whatever the page's button style; `colour: theme` makes them look like the
page's other buttons. Colours and classes: [styling.md](styling.md).

## Telegram button

| `action` | Fields | Link |
|---|---|---|
| `chat` (default) | `username` or `phone`, optional `message` | `t.me/<username>?text=<message>` or `t.me/+<international number>?text=<message>` |
| `channel` | `username` | `t.me/<username>` |
| `group` (public) | `username` | `t.me/<username>` |
| `bot` | `username` (must end in `bot`), optional `start` (up to 64 of `A-Z a-z 0-9 _ -`) | `t.me/<bot>?start=<start>` |
| `invite` (private group or channel) | `invite_link`: `https://t.me/+…`, `t.me/joinchat/…` or `+…` | `t.me/+<hash>` |
| `share` | optional `share_url` (default: the page's own address), optional `message` | `t.me/share/url?url=<url>&text=<message>` |

Usernames may be typed as `abebe_shop`, `@abebe_shop` or `https://t.me/abebe_shop`: 5 to 32
letters, digits and `_`, starting with a letter, no trailing or double `_`, and never one of
Telegram's own paths (`share`, `joinchat`, `proxy`, …). Link formats:
<https://core.telegram.org/api/links>.

## WhatsApp button

| `action` | Fields | Link |
|---|---|---|
| `chat` (default) | `phone`, optional `message` | `wa.me/<international number>?text=<message>` |
| `catalog` | `phone` (a WhatsApp Business account) | `wa.me/c/<international number>` |
| `channel` | `invite_link`: `whatsapp.com/channel/…` | `https://whatsapp.com/channel/<id>` |
| `group` | `invite_link`: `chat.whatsapp.com/…` | `https://chat.whatsapp.com/<code>` |
| `share` | optional `share_url` (default: the page's own address), optional `message` | `wa.me/?text=<message> <url>` |

## Phone numbers

Chat links need the international number. `internationalNumber()` in
`packages/core/src/messaging.ts` accepts `+251 911 234567`, `00251…`, `251911234567` and
Ethiopian local numbers (`0911 234567`, `0711 234567`, `911234567`), which it reads as `+251`.
Any other number without a country code is refused with "add the country code", because a
link can't guess it. Spaces, dashes and brackets are fine.

## Rules

- **Web links only.** Pages never write `tg://` or `whatsapp://` links. The https addresses
  open the app on a phone and the web version on a computer, pass the page's http(s)-only link
  check, and can be shortened by the host.
- **Through the host's links map.** Every button and contact link is in `extractLinks()`
  (key = block id, or `<block id>/whatsapp|telegram` for contact), so the host can replace it
  with a short link. The host must keep the query string (`?text=`, `?start=`) exactly as
  given when it redirects; it is already URL-encoded (UTF-8, so Amharic works).
- **Except sharing the page itself.** A share button without `share_url` shares the page's own
  address, which is only known at publish time, so its link is built while rendering and is
  not in `extractLinks()`. It sends the `share` beacon like the share block.
- **No JavaScript.** Every button is a plain link.
- **Editor.** Each field's schema carries a `description` (shown as the hint) and
  `x-show-when: { action: [...] }`, so the schema-driven form only shows the fields the chosen
  action uses.
