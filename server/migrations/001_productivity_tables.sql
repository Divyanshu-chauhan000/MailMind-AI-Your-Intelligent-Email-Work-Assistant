CREATE TABLE IF NOT EXISTS tasks (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  email_id VARCHAR(255) DEFAULT NULL,
  title VARCHAR(500) NOT NULL,
  description TEXT,
  due_date DATE DEFAULT NULL,
  priority ENUM('High', 'Medium', 'Low') NOT NULL DEFAULT 'Medium',
  completed TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_tasks_user_status_due (user_id, completed, due_date),
  KEY idx_tasks_email (email_id),
  CONSTRAINT fk_tasks_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS follow_ups (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  email_id VARCHAR(255) NOT NULL,
  recipient_name VARCHAR(255) NOT NULL,
  subject VARCHAR(500) NOT NULL,
  follow_up_date DATE DEFAULT NULL,
  draft TEXT,
  completed TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_follow_ups_user_status_date (user_id, completed, follow_up_date),
  KEY idx_follow_ups_email (email_id),
  CONSTRAINT fk_follow_ups_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_settings (
  user_id INT NOT NULL,
  automatic_summaries TINYINT(1) NOT NULL DEFAULT 1,
  automatic_task_extraction TINYINT(1) NOT NULL DEFAULT 1,
  daily_digest TINYINT(1) NOT NULL DEFAULT 0,
  important_email_alerts TINYINT(1) NOT NULL DEFAULT 1,
  default_reply_tone ENUM('Professional', 'Friendly', 'Formal', 'Concise', 'Polite') NOT NULL DEFAULT 'Professional',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
