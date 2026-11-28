CREATE TYPE "public"."checkin_cadence" AS ENUM('daily', 'weekdays', 'weekly', 'off');--> statement-breakpoint
CREATE TYPE "public"."founder_status" AS ENUM('invited', 'onboarding', 'active', 'paused');--> statement-breakpoint
CREATE TYPE "public"."wa_message_direction" AS ENUM('inbound', 'outbound');--> statement-breakpoint
CREATE TYPE "public"."wa_message_status" AS ENUM('received', 'pending', 'sent', 'delivered', 'read', 'failed');--> statement-breakpoint
CREATE TYPE "public"."wa_message_type" AS ENUM('text', 'image', 'audio', 'video', 'document', 'interactive', 'template', 'unsupported');--> statement-breakpoint
CREATE TYPE "public"."idea_source" AS ENUM('chat', 'checkin', 'call', 'agent');--> statement-breakpoint
CREATE TYPE "public"."idea_status" AS ENUM('idea', 'scripted', 'recorded', 'editing', 'ready', 'posted', 'dropped');--> statement-breakpoint
CREATE TYPE "public"."media_kind" AS ENUM('raw_video', 'image', 'audio', 'document', 'rendered', 'preview');--> statement-breakpoint
CREATE TYPE "public"."video_job_status" AS ENUM('queued', 'transcribing', 'planning', 'rendering', 'awaiting_feedback', 'approved', 'failed');--> statement-breakpoint
CREATE TYPE "public"."checkin_kind" AS ENUM('daily', 'weekly');--> statement-breakpoint
CREATE TYPE "public"."agent_role" AS ENUM('user', 'assistant', 'system');--> statement-breakpoint
CREATE TABLE "agent_memories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"founder_id" uuid NOT NULL,
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "brand_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"founder_id" uuid NOT NULL,
	"one_liner" text,
	"audience" text,
	"voice" text,
	"goals" text,
	"pillars" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"dos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"donts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"example_posts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"caption_style" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "brand_profiles_founderId_unique" UNIQUE("founder_id")
);
--> statement-breakpoint
CREATE TABLE "founders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wa_id" text NOT NULL,
	"name" text,
	"company" text,
	"role" text,
	"timezone" text DEFAULT 'Europe/Berlin' NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"status" "founder_status" DEFAULT 'invited' NOT NULL,
	"platforms" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"checkin_cadence" "checkin_cadence" DEFAULT 'weekdays' NOT NULL,
	"checkin_hour" integer DEFAULT 9 NOT NULL,
	"weekly_checkin_day" integer DEFAULT 1 NOT NULL,
	"last_inbound_at" timestamp with time zone,
	"onboarded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "founders_waId_unique" UNIQUE("wa_id")
);
--> statement-breakpoint
CREATE TABLE "wa_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"founder_id" uuid,
	"wa_id" text NOT NULL,
	"provider_message_id" text,
	"context_provider_message_id" text,
	"direction" "wa_message_direction" NOT NULL,
	"type" "wa_message_type" NOT NULL,
	"status" "wa_message_status" NOT NULL,
	"sent_by" text,
	"text_body" text,
	"interactive_id" text,
	"media_asset_id" uuid,
	"transcription" text,
	"agent_seen_at" timestamp with time zone,
	"error" text,
	"raw_payload" jsonb,
	"sent_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wa_webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_key" text NOT NULL,
	"payload" jsonb NOT NULL,
	"processed_at" timestamp with time zone,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wa_webhook_events_eventKey_unique" UNIQUE("event_key")
);
--> statement-breakpoint
CREATE TABLE "content_drafts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"founder_id" uuid NOT NULL,
	"idea_id" uuid,
	"platform" text NOT NULL,
	"kind" text DEFAULT 'post' NOT NULL,
	"body" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content_ideas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"founder_id" uuid NOT NULL,
	"title" text NOT NULL,
	"hook" text,
	"angle" text,
	"format" text,
	"platform" text,
	"pillar" text,
	"status" "idea_status" DEFAULT 'idea' NOT NULL,
	"source" "idea_source" DEFAULT 'chat' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"founder_id" uuid NOT NULL,
	"kind" "media_kind" NOT NULL,
	"storage_path" text NOT NULL,
	"mime_type" text NOT NULL,
	"filename" text,
	"size_bytes" bigint,
	"duration_sec" real,
	"width" integer,
	"height" integer,
	"transcript_text" text,
	"transcript_words" jsonb,
	"source_wa_message_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "video_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"founder_id" uuid NOT NULL,
	"idea_id" uuid,
	"asset_ids" jsonb NOT NULL,
	"brief" text NOT NULL,
	"status" "video_job_status" DEFAULT 'queued' NOT NULL,
	"edit_plan" jsonb,
	"revision_of" uuid,
	"feedback" text,
	"output_asset_id" uuid,
	"preview_asset_id" uuid,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "checkins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"founder_id" uuid NOT NULL,
	"kind" "checkin_kind" NOT NULL,
	"local_date" text NOT NULL,
	"sent_via" text,
	"message" text,
	"sent_at" timestamp with time zone,
	"responded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voice_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"founder_id" uuid NOT NULL,
	"room_name" text NOT NULL,
	"join_token_hash" text NOT NULL,
	"topic" text,
	"expires_at" timestamp with time zone NOT NULL,
	"joined_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"transcript" jsonb,
	"summary" text,
	"idea_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voice_sessions_roomName_unique" UNIQUE("room_name"),
	CONSTRAINT "voice_sessions_joinTokenHash_unique" UNIQUE("join_token_hash")
);
--> statement-breakpoint
CREATE TABLE "agent_conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"founder_id" uuid NOT NULL,
	"summary" text,
	"closed_at" timestamp with time zone,
	"last_active_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_messages" (
	"seq" bigserial PRIMARY KEY NOT NULL,
	"founder_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"role" "agent_role" NOT NULL,
	"content" jsonb NOT NULL,
	"channel" text DEFAULT 'whatsapp' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agent_memories" ADD CONSTRAINT "agent_memories_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_profiles" ADD CONSTRAINT "brand_profiles_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wa_messages" ADD CONSTRAINT "wa_messages_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_drafts" ADD CONSTRAINT "content_drafts_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_drafts" ADD CONSTRAINT "content_drafts_idea_id_content_ideas_id_fk" FOREIGN KEY ("idea_id") REFERENCES "public"."content_ideas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_ideas" ADD CONSTRAINT "content_ideas_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video_jobs" ADD CONSTRAINT "video_jobs_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video_jobs" ADD CONSTRAINT "video_jobs_idea_id_content_ideas_id_fk" FOREIGN KEY ("idea_id") REFERENCES "public"."content_ideas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video_jobs" ADD CONSTRAINT "video_jobs_output_asset_id_media_assets_id_fk" FOREIGN KEY ("output_asset_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video_jobs" ADD CONSTRAINT "video_jobs_preview_asset_id_media_assets_id_fk" FOREIGN KEY ("preview_asset_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkins" ADD CONSTRAINT "checkins_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_sessions" ADD CONSTRAINT "voice_sessions_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_conversations" ADD CONSTRAINT "agent_conversations_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_messages" ADD CONSTRAINT "agent_messages_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agent_memories_founder_id_created_at_index" ON "agent_memories" USING btree ("founder_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "wa_messages_provider_message_id_index" ON "wa_messages" USING btree ("provider_message_id");--> statement-breakpoint
CREATE INDEX "wa_messages_founder_id_created_at_index" ON "wa_messages" USING btree ("founder_id","created_at");--> statement-breakpoint
CREATE INDEX "content_drafts_founder_id_created_at_index" ON "content_drafts" USING btree ("founder_id","created_at");--> statement-breakpoint
CREATE INDEX "content_ideas_founder_id_status_index" ON "content_ideas" USING btree ("founder_id","status");--> statement-breakpoint
CREATE INDEX "media_assets_founder_id_created_at_index" ON "media_assets" USING btree ("founder_id","created_at");--> statement-breakpoint
CREATE INDEX "video_jobs_founder_id_created_at_index" ON "video_jobs" USING btree ("founder_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "checkins_founder_id_kind_local_date_index" ON "checkins" USING btree ("founder_id","kind","local_date");--> statement-breakpoint
CREATE INDEX "voice_sessions_founder_id_created_at_index" ON "voice_sessions" USING btree ("founder_id","created_at");--> statement-breakpoint
CREATE INDEX "agent_conversations_founder_id_created_at_index" ON "agent_conversations" USING btree ("founder_id","created_at");--> statement-breakpoint
CREATE INDEX "agent_messages_conversation_id_seq_index" ON "agent_messages" USING btree ("conversation_id","seq");