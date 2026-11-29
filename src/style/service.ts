import { getFounder } from '../founders/repository.js';
import { logger } from '../logger.js';
import { sendText, WhatsAppWindowClosedError } from '../whatsapp/outbound.js';
import { distillPlaybook, playbookUpdateMessage } from './playbook.js';

/** Worker job: re-distill the playbook and tell the founder what changed. */
export async function runStyleDistill(founderId: string): Promise<void> {
  const founder = await getFounder(founderId);
  if (!founder) return;
  const result = await distillPlaybook(founderId);
  if (!result) return;
  logger.info(
    { founderId, posts: result.posts, creators: result.creators },
    '[style] playbook updated',
  );
  try {
    // sentBy 'system' so the agent sees it next turn as an automatic message.
    await sendText(founder, playbookUpdateMessage(result.playbook, result.posts, result.creators), {
      sentBy: 'system',
    });
  } catch (error) {
    if (error instanceof WhatsAppWindowClosedError) {
      logger.info({ founderId }, '[style] window closed, playbook note not sent');
    } else throw error;
  }
}
