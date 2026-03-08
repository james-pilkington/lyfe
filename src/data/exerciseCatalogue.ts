export const EXERCISE_CATALOGUE: Record<string, string[]> = {
  Chest: [
    'Bench Press', 'Incline Bench Press', 'Decline Bench Press',
    'Dumbbell Fly', 'Cable Fly', 'Push-Up', 'Chest Dip'
  ],
  Back: [
    'Deadlift', 'Pull-Up', 'Chin-Up', 'Barbell Row', 'Dumbbell Row',
    'Lat Pulldown', 'Seated Cable Row', 'Face Pull', 'T-Bar Row',
    'Back Extension'
  ],
  Shoulders: [
    'Overhead Press', 'Dumbbell Shoulder Press', 'Lateral Raise',
    'Front Raise', 'Rear Delt Fly', 'Arnold Press', 'Shrug', 'Upright Row',
  ],
  Triceps: [
    'Arm Extension','Tricep Pushdown', 'Cable Pushdown (Bar)', 'Cable Pushdown (Rope)', 
    'Skull Crusher',
    'Overhead Tricep Extension', 'Close-Grip Bench Press',
  ],
  Biceps: [
    'Wide Grip Barbell Curl', 'Reverse Grip Barbell Curl', 'Dumbbell Curl', 'Hammer Curl', 'Preacher Curl',
    'Concentration Curl', 'Seated Curl Machine'
  ],
  Legs: [
    'Squat', 'Front Squat', 'Leg Press', 'Romanian Deadlift', 'Lunges',
    'Bulgarian Split Squat', 'Leg Curl', 'Leg Extension', 'Calf Raise',
    'Seated Calf Raise', 'Laying Leg Curl',
  ],
  Core: [
    'Plank', 'Crunch', 'Sit-Up', 'Leg Raise', 'Russian Twist',
    'Ab Rollout', 'Cable Crunch', 'Hanging Knee Raise',
  ],
};

/** Reverse lookup: exercise name → muscle group */
export const EXERCISE_TO_MUSCLE: Record<string, string> = {};
Object.entries(EXERCISE_CATALOGUE).forEach(([group, names]) => {
  names.forEach((name) => { EXERCISE_TO_MUSCLE[name] = group; });
});
