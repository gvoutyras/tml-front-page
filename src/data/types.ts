export interface Artist {
  id: string;
  name: string;
}

export interface SetSlot {
  id: string;
  title: string;
  artists: Artist[];
  start: string; // "HH:MM"
  end: string; // "HH:MM"
}

export interface StageSchedule {
  name: string;
  sets: SetSlot[];
}

export interface DaySchedule {
  date: string; // "YYYY-MM-DD"
  label: string; // "Friday"
  stages: StageSchedule[];
}

export interface Schedule {
  festival: string;
  weekend: string;
  source: string;
  days: DaySchedule[];
}
