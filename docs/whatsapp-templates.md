# WhatsApp message templates

Free-form messages are only allowed within 24h of the founder's last message.
Proactive messages outside that window (check-ins, "video ready", call recaps)
use these templates. Create them in **Meta Business Manager → WhatsApp Manager →
Message templates** with exactly these names, language `en` (or set
`WHATSAPP_TEMPLATE_LANGUAGE`), and **positional** variables.
Source of truth: `src/whatsapp/templates.ts`.

| Name             | Category | Body                                                                       | Quick replies             |
| ---------------- | -------- | -------------------------------------------------------------------------- | ------------------------- |
| `checkin_daily`  | Utility  | `Hey {{1}}, your content check-in is here: {{2}}`                          | `Let's go`, `Not today`   |
| `checkin_weekly` | Utility  | `Hey {{1}}, time to plan this week’s content. {{2}}`                       | `Plan by chat`, `Call me` |
| `video_ready`    | Utility  | `Hey {{1}}, your edited video "{{2}}" is ready. Reply to see it.`          | `Show me`                 |
| `call_summary`   | Utility  | `Thanks for the ideation call, {{1}}! Summary: {{2}} Reply to keep going.` | –                         |

Sample values for review: `{{1}}` = `Jane`, `{{2}}` = `the pricing story idea is scripted — want to record it today?`

Meta may recategorize check-ins as Marketing; that only changes pricing.
A tap on a template quick reply arrives as a `button` message and reaches the
agent as `[Tapped button: ...]`, which also reopens the 24h window.
