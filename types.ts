
export type ActivityCategory = 'Animation' | 'Game' | 'Story' | 'Interactive';
export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface Step4Entry {
  image: string;
  caption: string;
}

export interface Activity {
  activity_id: number;
  activity_title: string;
  subtitle: string;
  category: ActivityCategory;
  difficulty: Difficulty;
  duration: string;
  step1_title: string;
  step1_text: string;
  step2_title: string;
  step2_text: string;
  step3_title: string;
  step3_text: string;
  step4_title: string;
  step4_text: string;
  step5_title: string;
  step5_text: string;
  showStep5?: boolean;
  showDuration?: boolean;
  isTemplate?: boolean;
  step4_image_count: number;
  page_layout: 'portrait' | 'landscape';
  image_folder: string;
  custom_images?: {
    preview_start?: string;
    preview_end?: string;
    step1?: string;
    step2?: string;
    step3?: string;
    step5?: string;
    step4_entries?: Step4Entry[];
  };
}

export interface HandoutPack {
  id: string;
  name: string;
  activityIds: number[];
  createdAt: string;
  batchId: string;
}

export interface CourseSettings {
  courseName: string;
  authorName: string;
  teacherName: string;
  batchId: string;
  showStudentNameField: boolean;
  inkSaverMode: boolean;
  showDuration: boolean;
  showDifficulty: boolean;
  showStep5: boolean;
  autoSaveEnabled: boolean;
  autoSaveInterval: number; // Interval in seconds
  headerHeight: number; // Percentage of page height
  footerHeight: number; // Percentage of page height
  bookGutter: number; // Extra margin for binding in mm
}

export enum ViewMode {
  DASHBOARD = 'DASHBOARD',
  EDITOR = 'EDITOR',
  PREVIEW = 'PREVIEW',
  HANDOUTS = 'HANDOUTS'
}
