-- CreateTable
CREATE TABLE `expert_languages` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `language` VARCHAR(191) NOT NULL,
    `dialect` VARCHAR(191) NULL,
    `proficiency` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `expert_languages_user_id_idx`(`user_id`),
    INDEX `expert_languages_language_dialect_idx`(`language`, `dialect`),
    UNIQUE INDEX `expert_languages_user_id_language_dialect_key`(`user_id`, `language`, `dialect`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_tracks` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `type` ENUM('ROLE', 'LANGUAGE') NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `duration_minutes` INTEGER NOT NULL DEFAULT 20,
    `passing_score` INTEGER NOT NULL DEFAULT 75,
    `cooldown_days` INTEGER NOT NULL DEFAULT 14,
    `questions_json` JSON NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `assessment_tracks_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assessment_attempts` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `track_id` VARCHAR(191) NOT NULL,
    `language` VARCHAR(191) NULL,
    `dialect` VARCHAR(191) NULL,
    `status` ENUM('IN_PROGRESS', 'PASSED', 'FAILED', 'FLAGGED', 'APPEALED') NOT NULL DEFAULT 'IN_PROGRESS',
    `score` INTEGER NULL,
    `integrity_score` INTEGER NULL,
    `tab_switches` INTEGER NOT NULL DEFAULT 0,
    `paste_flags` INTEGER NOT NULL DEFAULT 0,
    `avg_latency_sec` DOUBLE NULL,
    `answers_json` JSON NOT NULL,
    `audio_url` LONGTEXT NULL,
    `audio_duration_sec` INTEGER NULL,
    `feedback_json` JSON NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completed_at` DATETIME(3) NULL,

    INDEX `assessment_attempts_user_id_track_id_idx`(`user_id`, `track_id`),
    INDEX `assessment_attempts_status_idx`(`status`),
    INDEX `assessment_attempts_completed_at_idx`(`completed_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `verification_badges` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `target_type` ENUM('SKILL', 'LANGUAGE') NOT NULL,
    `target_key` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL,
    `score` INTEGER NOT NULL,
    `top_vetted` BOOLEAN NOT NULL DEFAULT false,
    `issued_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `attempt_id` VARCHAR(191) NULL,

    INDEX `verification_badges_user_id_idx`(`user_id`),
    INDEX `verification_badges_target_type_target_key_idx`(`target_type`, `target_key`),
    UNIQUE INDEX `verification_badges_user_id_target_type_target_key_key`(`user_id`, `target_type`, `target_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `expert_languages` ADD CONSTRAINT `expert_languages_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `assessment_attempts` ADD CONSTRAINT `assessment_attempts_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `assessment_attempts` ADD CONSTRAINT `assessment_attempts_track_id_fkey` FOREIGN KEY (`track_id`) REFERENCES `assessment_tracks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `verification_badges` ADD CONSTRAINT `verification_badges_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `verification_badges` ADD CONSTRAINT `verification_badges_attempt_id_fkey` FOREIGN KEY (`attempt_id`) REFERENCES `assessment_attempts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

