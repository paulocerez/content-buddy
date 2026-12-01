/**
 * Create the LiveKit outbound SIP trunk Buddy uses for normal phone calls (CALL_CHANNEL=phone).
 * Get the address, number and credentials from your SIP provider (Twilio Elastic SIP
 * Trunking, Telnyx, …), then:
 *
 *   SIP_ADDRESS=example.pstn.twilio.com SIP_NUMBER=+4930123456 \
 *   SIP_USERNAME=… SIP_PASSWORD=… npm run sip:create-trunk
 *
 * Needs LIVEKIT_URL / LIVEKIT_API_KEY / LIVEKIT_API_SECRET. Prints the trunk id to set as
 * LIVEKIT_SIP_TRUNK_ID.
 */
import { SipClient } from 'livekit-server-sdk';
import { requireEnv } from '../src/env.js';

const { SIP_ADDRESS, SIP_NUMBER, SIP_USERNAME, SIP_PASSWORD } = process.env;
if (!SIP_ADDRESS || !SIP_NUMBER) {
  console.error('Set SIP_ADDRESS and SIP_NUMBER (plus SIP_USERNAME / SIP_PASSWORD if required).');
  process.exit(1);
}

const sip = new SipClient(
  requireEnv('LIVEKIT_URL'),
  requireEnv('LIVEKIT_API_KEY'),
  requireEnv('LIVEKIT_API_SECRET'),
);
const trunk = await sip.createSipOutboundTrunk(
  'content-buddy-outbound',
  SIP_ADDRESS,
  [SIP_NUMBER],
  {
    transport: 0, // SIP_TRANSPORT_AUTO
    authUsername: SIP_USERNAME,
    authPassword: SIP_PASSWORD,
  },
);
console.log(`Created trunk. Set:\n  LIVEKIT_SIP_TRUNK_ID=${trunk.sipTrunkId}`);
