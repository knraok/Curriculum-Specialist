
import { Activity, ActivityCategory, Difficulty } from '../types';

const categories: ActivityCategory[] = ['Animation', 'Game', 'Story', 'Interactive'];
const difficulties: Difficulty[] = ['Beginner', 'Intermediate', 'Advanced'];

export const ACTIVITIES_DATA: Activity[] = [
  { 
    activity_id: 1, 
    activity_title: "Make the Cat Walk", 
    subtitle: "ScratchJr Movement Activity", 
    category: "Animation",
    difficulty: "Beginner",
    duration: "10 mins",
    step1_title: "Choose the Character", 
    step1_text: "Select the cat character from the library", 
    step2_title: "Choose the Background", 
    step2_text: "Pick a simple background like a park", 
    step3_title: "Place the Character", 
    step3_text: "Place the cat on the left side of the screen", 
    step4_title: "Add Move Blocks", 
    step4_text: "Use move right blocks to make the cat walk", 
    step5_title: "Run and Watch", 
    step5_text: "Press the green flag and watch the cat walk", 
    step4_image_count: 2, 
    page_layout: "portrait", 
    image_folder: "sjr_001" 
  },
  { 
    activity_id: 2, 
    activity_title: "Space Race Game", 
    subtitle: "Speed Challenge", 
    category: "Game",
    difficulty: "Intermediate",
    duration: "20 mins",
    step1_title: "Select Space", 
    step1_text: "Choose the Moon or Stars background", 
    step2_title: "Select Rocket", 
    step2_text: "Pick the Rocket sprite", 
    step3_title: "Starting Line", 
    step3_text: "Place rocket at the bottom", 
    step4_title: "Add Logic", 
    step4_text: "Add speed blocks and a repeat loop", 
    step5_title: "Play Game", 
    step5_text: "Tap the rocket to start the countdown!", 
    step4_image_count: 3, 
    page_layout: "portrait", 
    image_folder: "sjr_002" 
  }
];

// Helper to fill missing entries for 100 activity book
const extendedActivities = [...ACTIVITIES_DATA];
if (extendedActivities.length < 100) {
    const baseCount = extendedActivities.length;
    for (let i = baseCount + 1; i <= 100; i++) {
        const template = extendedActivities[(i - 1) % baseCount];
        extendedActivities.push({
            ...template,
            activity_id: i,
            activity_title: `${template.activity_title} #${i}`,
            category: categories[i % categories.length],
            difficulty: difficulties[i % difficulties.length],
            duration: `${10 + (i % 5) * 5} mins`,
            image_folder: `sjr_${i.toString().padStart(3, '0')}`
        });
    }
}
export const FULL_ACTIVITIES = extendedActivities;
