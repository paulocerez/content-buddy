CREATE TYPE "public"."scheduled_call_status" AS ENUM('pending', 'dialing', 'answered', 'missed', 'skipped', 'cancelled');--> statement-breakpoint
CREATE TABLE "scheduled_calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"founder_id" uuid NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"topic" text,
	"status" "scheduled_call_status" DEFAULT 'pending' NOT NULL,
	"outcome" text,
	"voice_session_id" uuid,
	"whatsapp_call_id" text,
	"dialed_at" timestamp with time zone,
	"answered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scheduled_calls_whatsappCallId_unique" UNIQUE("whatsapp_call_id")
);
--> statement-breakpoint
ALTER TABLE "founders" ADD COLUMN "call_permission_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "founders" ADD COLUMN "call_permission_permanent" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "founders" ADD COLUMN "call_permission_declined_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "founders" ADD COLUMN "missed_call_streak" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "voice_sessions" ADD COLUMN "via" text DEFAULT 'link' NOT NULL;--> statement-breakpoint
ALTER TABLE "scheduled_calls" ADD CONSTRAINT "scheduled_calls_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scheduled_calls" ADD CONSTRAINT "scheduled_calls_voice_session_id_voice_sessions_id_fk" FOREIGN KEY ("voice_session_id") REFERENCES "public"."voice_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "scheduled_calls_founder_id_due_at_index" ON "scheduled_calls" USING btree ("founder_id","due_at");--> statement-breakpoint
CREATE INDEX "scheduled_calls_status_due_at_index" ON "scheduled_calls" USING btree ("status","due_at");