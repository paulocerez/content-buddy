CREATE TABLE "style_examples" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"founder_id" uuid NOT NULL,
	"creator" text NOT NULL,
	"platform" text DEFAULT 'linkedin' NOT NULL,
	"body" text NOT NULL,
	"source_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "brand_profiles" ADD COLUMN "style_playbook" jsonb;--> statement-breakpoint
ALTER TABLE "brand_profiles" ADD COLUMN "style_playbook_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "brand_profiles" ADD COLUMN "style_playbook_example_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "style_examples" ADD CONSTRAINT "style_examples_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "style_examples_founder_id_created_at_index" ON "style_examples" USING btree ("founder_id","created_at");--> statement-breakpoint
INSERT INTO "style_examples" ("founder_id", "creator", "body")
SELECT bp."founder_id", 'unknown', p.value
FROM "brand_profiles" bp, jsonb_array_elements_text(bp."example_posts") AS p(value)
WHERE length(trim(p.value)) > 0;
