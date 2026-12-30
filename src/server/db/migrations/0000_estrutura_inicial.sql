CREATE TABLE "ai_usage" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "ai_usage_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"day" date NOT NULL,
	"visitor_hash" text NOT NULL,
	"outcome" text NOT NULL,
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"cost_micro_usd" integer DEFAULT 0 NOT NULL,
	"duration_ms" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "analyses" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"masked_text" text NOT NULL,
	"rules" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "index_values" (
	"index" text NOT NULL,
	"month" date NOT NULL,
	"percent" numeric(9, 4) NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL,
	CONSTRAINT "index_values_index_month_pk" PRIMARY KEY("index","month")
);
--> statement-breakpoint
CREATE TABLE "sample_contracts" (
	"slug" text PRIMARY KEY NOT NULL,
	"position" integer NOT NULL,
	"label" text NOT NULL,
	"title" text NOT NULL,
	"text" text NOT NULL,
	"rules" jsonb NOT NULL,
	CONSTRAINT "sample_contracts_position_unique" UNIQUE("position")
);
--> statement-breakpoint
CREATE INDEX "ai_usage_day_visitor_idx" ON "ai_usage" USING btree ("day","visitor_hash");--> statement-breakpoint
CREATE INDEX "analyses_expires_at_idx" ON "analyses" USING btree ("expires_at");