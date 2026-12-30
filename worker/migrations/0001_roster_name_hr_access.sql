ALTER TABLE `rosters` ADD `name` text;
--> statement-breakpoint
ALTER TABLE `employees` ADD `hr_access` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `employees` ADD `hr_access_until` text;
