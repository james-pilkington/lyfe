# Lyfe - Product Requirements & Architecture

## Overview
Lyfe is a cross-platform (iOS and Web) "Life OS" application built with React Native (Expo). It uses Firebase for Authentication and Firestore for cloud data syncing. 

## 1. Firestore Data Model & TypeScript Interfaces
All user data will be stored securely under a root `users` collection. 
Path structure: `users/{userId}/{subcollection}/{documentId}`

### User Profile (`users/{userId}`)
* `email`: string
* `targetWeight`: number (optional)
* `pomodoroPreference`: number (default: 25)
* `createdAt`: timestamp

### Tasks (`users/{userId}/tasks`)
* `id`: string
* `title`: string
* `description`: string
* `category`: string (or array of tags)
* `status`: string ('todo', 'in-progress', 'done')
* `priority`: string ('low', 'medium', 'high')
* `dueDate`: timestamp (optional)
* `completedAt`: timestamp (optional)
* `pomodoroCount`: number (tracks how many sessions spent on this task)

### Pomodoro Sessions (`users/{userId}/pomodoro_sessions`)
* `id`: string
* `taskId`: string (optional, linked to a specific task)
* `durationMinutes`: number
* `completedAt`: timestamp

### Workouts (`users/{userId}/workouts`)
* `id`: string
* `date`: timestamp
* `type`: string ('strength', 'cardio')
* `name`: string (e.g., "Push Day", "Morning Run")
* `cardioData`: object (optional) -> { `distance`: number, `time`: number, `speed`: number, `calories`: number }
* `strengthData`: array of objects (optional) -> [{ `exerciseName`: string, `muscleGroup`: string, `sets`: [{ `reps`: number, `weight`: number }] }]

### Health Metrics (`users/{userId}/health_metrics`)
* `id`: string
* `date`: timestamp
* `weight`: number
* `foodLog`: object (optional) -> { `calories`: number, `protein`: number, `carbs`: number, `fat`: number }

### Habits (`users/{userId}/habits`)
* `id`: string
* `name`: string
* `type`: string ('boolean', 'linked_workout')
* `linkedWorkoutType`: string (optional, e.g., 'strength', 'cardio')
* `createdAt`: timestamp

### Habit Logs (`users/{userId}/habit_logs`)
* `id`: string
* `habitId`: string
* `date`: timestamp (start of day)
* `completed`: boolean

### Work Links (`users/{userId}/links`)
* `id`: string
* `title`: string
* `url`: string
* `description`: string
* `tags`: array of strings
* `icon`: string (icon name or URL)
* `parentId`: string | null (If null, it's a root level item. If it has an ID, it belongs inside a folder tile)

---

## 2. Application Modules (To Be Built Sequentially)

### Module A: Dashboard
* Start quick productivity session (Pomodoro timer widget).
* List view of 'Tasks due today'.
* List of 'Habits not completed today'.

### Module B: Productivity 
* Pomodoro timer with event saver (saving to `pomodoro_sessions`).
* To-do list with toggleable views: List View or Kanban View.
* To-do list should allow for recuring tasks.

### Module C: Health & Fitness
* Daily Food Tracker logging calories and macros.
* Workout repository, list of workouts per muscle group to be used in the workout tracker
* Workout Tracker (Cardio logs and Strength logs with dynamic set/rep inputs).
* Weight target and tracking input.
* Daily calorie and steps logs method


### Module D: Habits
* Weekly grid view showing habit completions.
* Each habit will be its only container, with a unique color
* Button to add new habits.
* Smart Habits: Fixed habits for "Lift Weights" and "Running" that automatically check the `workouts` subcollection to see if an event exists for that day, marking themselves complete if found. Other habits are simple tap-to-toggle booleans.

### Module E: Data View
* Calendar Summary: Heatmap or color-coded view of what happened each day.
* Charts: Weight loss over time (against `targetWeight`).
* Charts: Run distance and speed over time.

### Module F: Work / Dashboard Links
* Tiled, customizable links page (Apps and Web pages).
* 1-Layer Folder system: A tile can act as a folder, opening a popup with child items inside.
* Search bar to filter links by title, description, or tags.