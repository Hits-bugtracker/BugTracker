export const API_BASE = "";

export const STATUS_LABELS = {
  Created: "Создан",
  Assigned: "Назначен",
  InProgress: "В работе",
  OnReview: "На проверке",
  Rework: "На доработке",
  Closed: "Закрыт",
};

export const STATUS_CLASS = {
  Created: "created",
  Assigned: "assigned",
  InProgress: "assigned",
  OnReview: "review",
  Rework: "rework",
  Closed: "closed",
};

export const PRIORITY_LABELS = {
  Low: "Низкий",
  Normal: "Обычный",
  Medium: "Обычный",
  High: "Высокий",
  Urgent: "Срочный",
};

export const PRIORITY_CLASS = {
  Low: "low",
  Normal: "medium",
  Medium: "medium",
  High: "high",
  Urgent: "high",
};

export const SEVERITY_LABELS = { Low: "Низкая", Medium: "Средняя", High: "Высокая" };

export const ROLE_LABELS = { lead: "Лид", tester: "Тестировщик", developer: "Разработчик" };

export const AUDIT_LABELS = {
  Created: "Создан",
  Assigned: "Назначен",
  Started: "В работе",
  SolutionSubmitted: "Решение отправлено",
  Closed: "Закрыт",
  Reworked: "На доработку",
};