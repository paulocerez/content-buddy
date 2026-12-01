ALTER TABLE "content_ideas" ADD COLUMN "planned_date" date;--> statement-breakpoint
ALTER TABLE "content_ideas" ADD COLUMN "planned_time" text;--> statement-breakpoint
CREATE INDEX "content_ideas_founder_id_planned_date_index" ON "content_ideas" USING btree ("founder_id","planned_date");