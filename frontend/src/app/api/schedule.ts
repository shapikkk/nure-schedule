import { apiUrl } from "@/constants/api";

export type Lesson = {
  date: string;
  time: string;
  subject: string;
  teacher: string;
  auditory: string;
  type?: string;
};

export type LegendItem = {
  shortName: string;
  fullName: string;
};

export type ScheduleData = {
  lessons: Lesson[];
  legend: LegendItem[];
};

type ScheduleResponse = {
  ok: boolean;
  lessons: Lesson[];
  legend?: LegendItem[];
  error?: string;
};

export async function getSchedule(
    groupId: string,
    firstDate: string,
    lastDate: string,
    groupName?: string
): Promise<ScheduleData> {
  const url = new URL(`${apiUrl}/schedule`);
  url.searchParams.append("groupId", groupId);
  url.searchParams.append("firstDate", firstDate);
  url.searchParams.append("lastDate", lastDate);
  if (groupName) url.searchParams.append("groupName", groupName);

  const res = await fetch(url.toString());

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || `Server error: ${res.status}`);
  }

  const data: ScheduleResponse = await res.json();

  if (!data.ok) {
    throw new Error(data.error || "Failed to fetch schedule");
  }

  return { lessons: data.lessons, legend: data.legend || [] };
}