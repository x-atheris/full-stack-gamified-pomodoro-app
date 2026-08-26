import { relations } from "drizzle-orm";
import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  auraPoints: integer("aura_points").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const subjects = pgTable("subjects", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  color: text("color").notNull().default("#8b5cf6"),
  goalMinutes: integer("goal_minutes").notNull().default(150),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const tasks = pgTable("tasks", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  subjectId: uuid("subject_id").references(() => subjects.id, {
    onDelete: "set null",
  }),
  title: text("title").notNull(),
  priority: text("priority", { enum: ["low", "medium", "high"] })
    .notNull()
    .default("medium"),
  done: boolean("done").notNull().default(false),
  dueDate: text("due_date"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const blockedApps = pgTable("blocked_apps", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").notNull().default("social"),
  icon: text("icon").notNull().default("smartphone"),
  color: text("color").notNull().default("#e1306c"),
  blocked: boolean("blocked").notNull().default(true),
  detections: integer("detections").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const focusSessions = pgTable("focus_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  subjectId: uuid("subject_id").references(() => subjects.id, {
    onDelete: "set null",
  }),
  mode: text("mode", { enum: ["focus", "break"] })
    .notNull()
    .default("focus"),
  plannedMinutes: integer("planned_minutes").notNull(),
  actualMinutes: integer("actual_minutes").notNull(),
  completed: boolean("completed").notNull().default(false),
  distractions: integer("distractions").notNull().default(0),
  auraEarned: integer("aura_earned").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  endedAt: timestamp("ended_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const distractionEvents = pgTable("distraction_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => focusSessions.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["app", "tab", "notification"] })
    .notNull()
    .default("app"),
  source: text("source").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  subjects: many(subjects),
  tasks: many(tasks),
  blockedApps: many(blockedApps),
  sessions: many(focusSessions),
}));

export const subjectsRelations = relations(subjects, ({ one, many }) => ({
  user: one(users, { fields: [subjects.userId], references: [users.id] }),
  tasks: many(tasks),
  sessions: many(focusSessions),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  user: one(users, { fields: [tasks.userId], references: [users.id] }),
  subject: one(subjects, { fields: [tasks.subjectId], references: [subjects.id] }),
}));

export const blockedAppsRelations = relations(blockedApps, ({ one }) => ({
  user: one(users, { fields: [blockedApps.userId], references: [users.id] }),
}));

export const focusSessionsRelations = relations(
  focusSessions,
  ({ one, many }) => ({
    user: one(users, { fields: [focusSessions.userId], references: [users.id] }),
    subject: one(subjects, {
      fields: [focusSessions.subjectId],
      references: [subjects.id],
    }),
    events: many(distractionEvents),
  })
);

export const distractionEventsRelations = relations(
  distractionEvents,
  ({ one }) => ({
    session: one(focusSessions, {
      fields: [distractionEvents.sessionId],
      references: [focusSessions.id],
    }),
  })
);

export type User = typeof users.$inferSelect;
export type Subject = typeof subjects.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type BlockedApp = typeof blockedApps.$inferSelect;
export type FocusSession = typeof focusSessions.$inferSelect;
export type DistractionEvent = typeof distractionEvents.$inferSelect;
