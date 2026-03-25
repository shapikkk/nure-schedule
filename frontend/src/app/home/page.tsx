"use client";

import { useEffect, useState, useMemo } from "react";
import { getSchedule, Lesson, LegendItem, ScheduleData } from "../api/schedule";
import { apiUrl } from "@/constants/api";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Video, Sun, Moon, ChevronDown } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";

type Period = 'current_week' | 'current_day' | 'tomorrow' | 'next_week' | 'custom';

const pad = (n: number) => n.toString().padStart(2, "0");

const formatDate = (date: Date) => {
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
};

const formatDateForInput = (date: Date) => {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const parseInputDate = (dateStr: string) => {
  if (!dateStr) return "";
  const [yyyy, mm, dd] = dateStr.split("-");
  return `${dd}.${mm}.${yyyy}`;
};

const parseUADate = (dateStr: string) => {
  const [dd, mm, yyyy] = dateStr.split(".");
  return new Date(parseInt(yyyy), parseInt(mm) - 1, parseInt(dd));
};

const formatUADateHeader = (dateStr: string) => {
  const dateObj = parseUADate(dateStr);
  const formatter = new Intl.DateTimeFormat('uk-UA', { weekday: 'short', day: 'numeric', month: 'long' });
  const formatted = formatter.format(dateObj);
  const parts = formatted.split(',');
  const dayName = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
  return [dayName, parts[1] ? parts[1].trim() : ""];
};

const formatLegendText = (text: string) => {
  if (!text) return null;
  const regex = /([А-ЯІЄЇҐ][а-яієїґ'’\-]+ [А-ЯІЄЇҐ]\.\s?[А-ЯІЄЇҐ]\.)/g;
  const parts = text.split(regex);
  
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      const encoded = encodeURIComponent(part.trim());
      return (
        <a 
          key={index}
          href={`https://nure.ua/?s=${encoded}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-500 hover:text-blue-400 dark:text-blue-400 dark:hover:text-blue-300 underline underline-offset-4 decoration-blue-500/30 hover:decoration-blue-500 transition-colors"
        >
          {part}
        </a>
      );
    }
    return <span key={index}>{part}</span>;
  });
};

const globalScheduleCache: Record<string, ScheduleData> = {};
const globalGroupNameCache = { value: "" };

function ScheduleCardSkeleton() {
  return (
    <Card className="border-none shadow-sm dark:bg-zinc-900/50 overflow-hidden ring-1 ring-zinc-200/60 dark:ring-zinc-800">
      <CardContent className="p-3 md:p-4 flex flex-col gap-2.5">
        <div className="flex items-end justify-between border-b border-zinc-100 dark:border-zinc-800/60 pb-2.5">
          <Skeleton className="h-4 w-12" />
          <Skeleton className="h-5 w-14 rounded-full" />
        </div>
        <div className="mt-1">
          <Skeleton className="h-4 w-4/5 mb-2" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <Skeleton className="h-5 w-16" />
        </div>
      </CardContent>
    </Card>
  );
}

const getTypeColorOption = (type?: string) => {
  if (!type) return "none";
  const t = type.toLowerCase();
  
  if (t.includes("лк") || t.includes("лек")) return "yellow";
  if (t.includes("пз") || t.includes("прак")) return "orange";
  if (t.includes("лб") || t.includes("лаб")) return "blue";
  if (t.includes("ісп") || t.includes("isp") || t.includes("екз")) return "red";
  if (t.includes("зал") || t.includes("zal")) return "cyan";
  if (t.includes("кнс") || t.includes("конс")) return "purple";
  
  return "none";
};

const getCardGlowClass = (type?: string) => {
  if (!type) return "ring-1 ring-zinc-200/60 dark:ring-zinc-800";
  const t = type.toLowerCase();
  
  if (t.includes("лк") || t.includes("лек")) 
    return "ring-2 ring-yellow-500/50 dark:ring-yellow-500/60 shadow-[0_0_20px_-5px_rgba(234,179,8,0.4)] bg-yellow-50/5 dark:bg-yellow-500/[0.02]";
  
  if (t.includes("пз") || t.includes("прак")) 
    return "ring-2 ring-orange-500/50 dark:ring-orange-500/60 shadow-[0_0_20px_-5px_rgba(249,115,22,0.4)] bg-orange-50/5 dark:bg-orange-500/[0.02]";
  
  if (t.includes("лб") || t.includes("лаб")) 
    return "ring-2 ring-blue-500/50 dark:ring-blue-500/60 shadow-[0_0_20px_-5px_rgba(59,130,246,0.4)] bg-blue-50/5 dark:bg-blue-500/[0.02]";
    
  if (t.includes("ісп") || t.includes("isp") || t.includes("екз")) 
    return "ring-2 ring-red-500/60 dark:ring-red-500/70 shadow-[0_0_25px_-5px_rgba(239,68,68,0.5)] bg-red-50/5 dark:bg-red-500/[0.03]";
    
  if (t.includes("зал") || t.includes("zal")) 
    return "ring-2 ring-cyan-500/50 dark:ring-cyan-500/60 shadow-[0_0_20px_-5px_rgba(6,182,212,0.4)] bg-cyan-50/5 dark:bg-cyan-500/[0.02]";
    
  if (t.includes("кнс") || t.includes("конс")) 
    return "ring-2 ring-purple-500/50 dark:ring-purple-500/60 shadow-[0_0_20px_-5px_rgba(168,85,247,0.4)] bg-purple-50/5 dark:bg-purple-500/[0.02]";
    
  return "ring-1 ring-zinc-200/60 dark:ring-zinc-800";
};

export default function Home() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [legend, setLegend] = useState<LegendItem[]>([]);
  const [loading, setLoading] = useState(false);
  
  const [period, setPeriod] = useState<Period>('current_week'); 
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  
  const [customStart, setCustomStart] = useState<string>(formatDateForInput(new Date()));
  const [customEnd, setCustomEnd] = useState<string>(formatDateForInput(new Date()));

  const [activeDateBasis, setActiveDateBasis] = useState<Date>(new Date());
  
  const [groupNameStr, setGroupNameStr] = useState<string>(() => {
    if (globalGroupNameCache.value) return globalGroupNameCache.value;
    if (typeof window !== 'undefined') {
      return localStorage.getItem('groupNameStr') || "";
    }
    return "";
  });
  const groupId = import.meta.env.VITE_GROUP_ID || "";

  useEffect(() => {
    if (groupId) {
      if (typeof window !== 'undefined' && localStorage.getItem('groupNameStr')) {
        const stored = localStorage.getItem('groupNameStr') || "";
        if (stored && !globalGroupNameCache.value) {
           globalGroupNameCache.value = stored;
           setGroupNameStr(stored);
        }
      }
      fetch(`${apiUrl}/group/${groupId}`)
        .then(res => res.json())
        .then(data => {
          if (data.ok && data.name) {
            globalGroupNameCache.value = data.name;
            setGroupNameStr(data.name);
            localStorage.setItem('groupNameStr', data.name);
          }
        })
        .catch(() => {});
    }
  }, [groupId]);

  const applyCustomPeriodAndFetch = () => {
    fetchSchedule();
  };

  const fetchSchedule = () => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    let firstDate = "";
    let lastDate = "";
    let basis = new Date(now);

    const dayOfWeek = now.getDay() || 7; 

    if (period === 'custom') {
      firstDate = parseInputDate(customStart);
      lastDate = parseInputDate(customEnd);
      if (customStart) basis = new Date(customStart);
    } else if (period === 'current_day') {
      firstDate = formatDate(now);
      lastDate = formatDate(now);
    } else if (period === 'tomorrow') {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      firstDate = formatDate(tomorrow);
      lastDate = formatDate(tomorrow);
      basis = tomorrow;
    } else if (period === 'current_week') {
      const monday = new Date(now);
      monday.setDate(now.getDate() - dayOfWeek + 1);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      firstDate = formatDate(monday);
      lastDate = formatDate(sunday);
      basis = monday;
    } else if (period === 'next_week') {
      const nextMonday = new Date(now);
      nextMonday.setDate(now.getDate() - dayOfWeek + 8);
      const nextSunday = new Date(nextMonday);
      nextSunday.setDate(nextMonday.getDate() + 6);
      firstDate = formatDate(nextMonday);
      lastDate = formatDate(nextSunday);
      basis = nextMonday;
    }

    setActiveDateBasis(basis);

    if (!firstDate || !lastDate || !groupNameStr || !groupId) {
      setLoading(false);
      return;
    }

    const cacheKey = `${groupId}_${firstDate}_${lastDate}_${groupNameStr}`;

    if (globalScheduleCache[cacheKey]) {
      const cached = globalScheduleCache[cacheKey];
      setLessons(prev => JSON.stringify(prev) === JSON.stringify(cached.lessons) ? prev : cached.lessons);
      setLegend(prev => JSON.stringify(prev) === JSON.stringify(cached.legend) ? prev : cached.legend);
      setLoading(false);
      
      getSchedule(groupId, firstDate, lastDate, groupNameStr)
        .then(data => {
          globalScheduleCache[cacheKey] = data;
          setLessons(prev => JSON.stringify(prev) === JSON.stringify(data.lessons) ? prev : data.lessons);
          setLegend(prev => JSON.stringify(prev) === JSON.stringify(data.legend) ? prev : data.legend);
        })
        .catch(() => {});
        
      return;
    }

    setLoading(true);
    getSchedule(groupId, firstDate, lastDate, groupNameStr)
      .then(data => {
        globalScheduleCache[cacheKey] = data;
        setLessons(prev => JSON.stringify(prev) === JSON.stringify(data.lessons) ? prev : data.lessons);
        setLegend(prev => JSON.stringify(prev) === JSON.stringify(data.legend) ? prev : data.legend);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!groupNameStr) return;
    if (period === 'custom') {
      setIsPickerOpen(true);
    } else {
      setIsPickerOpen(false);
      fetchSchedule();
    }
  }, [period, groupNameStr]);

  const toggleTheme = () => {
    setTheme(t => t === 'light' ? 'dark' : 'light');
  };

  const groupedLessons = useMemo(() => {
    const groups: Record<string, Lesson[]> = {};
    lessons.forEach(lesson => {
      if (!groups[lesson.date]) groups[lesson.date] = [];
      groups[lesson.date].push(lesson);
    });
    return groups;
  }, [lessons]);

  const gridDates = useMemo(() => {
    if (period === 'custom' && customStart && customEnd) {
      const start = new Date(customStart);
      const end = new Date(customEnd);
      start.setHours(0,0,0,0);
      end.setHours(0,0,0,0);
      
      const refs = [];
      let current = new Date(start);
      let safetyCount = 0;
      
      while (current <= end && safetyCount < 300) {
        const day = current.getDay();
        const str = formatDate(current);
        
        if (day >= 1 && day <= 5) {
          refs.push(str);
        } 
        else if (day === 6) {
          if (groupedLessons[str] && groupedLessons[str].length > 0) {
            refs.push(str);
          }
        }
        
        current.setDate(current.getDate() + 1);
        safetyCount++;
      }
      return refs;
    } else {
      const refs = [];
      
      const dayOfWeek = activeDateBasis.getDay() || 7;
      const monday = new Date(activeDateBasis);
      monday.setDate(activeDateBasis.getDate() - dayOfWeek + 1);
      for (let i = 0; i < 5; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        refs.push(formatDate(d));
      }

      const satDate = new Date(monday);
      satDate.setDate(monday.getDate() + 5);
      const satStr = formatDate(satDate);
      
      if (groupedLessons[satStr] && groupedLessons[satStr].length > 0) {
        refs.push(satStr);
      }
      
      return refs;
    }
  }, [activeDateBasis, period, customStart, customEnd, groupedLessons]);



  return (
    <div className={`${theme} font-sans h-screen overflow-hidden`}>
      <ScrollArea className="h-full bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 transition-colors duration-200">
        
        <div className="sticky top-4 z-50 flex flex-col items-center px-4 mb-10 pt-2 pointer-events-none">
          
          <div className="flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 p-1.5 sm:p-2 rounded-[1.5rem] sm:rounded-full bg-white/75 dark:bg-zinc-900/80 backdrop-blur-xl border border-zinc-200/60 dark:border-zinc-800/60 shadow-lg pointer-events-auto max-w-[98vw] sm:max-w-none w-full sm:w-auto overflow-hidden sm:overflow-visible">
            
            <div className="flex items-center pl-3.5 sm:pl-4 pr-1.5 sm:pr-3 py-1.5 sm:py-2 select-none text-zinc-900 dark:text-zinc-100 shrink min-w-[70px]">
              <img src="/favicon.svg" alt="Logo" className="w-5 h-5 mr-2 sm:mr-2.5 shrink-0" />
              <span className="font-semibold tracking-tight text-[13px] sm:text-sm truncate max-w-[100px] sm:max-w-none">{groupNameStr || "Завантаження..."}</span>
            </div>

            <div className="w-px h-6 sm:h-7 bg-zinc-200 dark:bg-zinc-800 mx-1 shrink-0" />
            
            <div className="relative group shrink-0 min-w-[145px] sm:min-w-[210px] flex-1">
              <select 
                value={period} 
                onChange={(e) => setPeriod(e.target.value as Period)}
                className="w-full appearance-none bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800 focus:bg-zinc-100 dark:focus:bg-zinc-800 text-[13px] sm:text-sm font-medium text-zinc-800 dark:text-zinc-200 rounded-full py-2 sm:py-2.5 pl-2.5 sm:pl-4 pr-8 sm:pr-10 outline-none transition-colors cursor-pointer truncate"
              >
                <option value="current_week">На поточний тиждень</option>
                <option value="next_week">На наступний тиждень</option>
                <option value="current_day">На сьогодні</option>
                <option value="tomorrow">На завтра</option>
                <option value="custom">За обраними датами</option>
              </select>
              <ChevronDown className="absolute right-2.5 sm:right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none shrink-0" />
            </div>

            <div className="w-px h-6 sm:h-7 bg-zinc-200 dark:bg-zinc-800 mx-1 shrink-0" />

            <Button 
              variant="ghost" 
              size="icon" 
              className="rounded-full w-9 h-9 sm:w-10 sm:h-10 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 mr-0.5 sm:mr-1 shrink-0"
              onClick={toggleTheme}
            >
              {theme === 'light' ? <Sun className="w-4 h-4 sm:w-5 sm:h-5" /> : <Moon className="w-4 h-4 sm:w-5 sm:h-5" />}
            </Button>
          </div>

          <div 
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] pointer-events-auto ${
              isPickerOpen ? "grid-rows-[1fr] opacity-100 mt-4" : "grid-rows-[0fr] opacity-0 mt-0"
            }`}
          >
            <div className="overflow-hidden">
              <div className="p-3 sm:p-4 bg-white/85 dark:bg-zinc-900/85 backdrop-blur-2xl border border-zinc-200/60 dark:border-zinc-800/60 shadow-xl rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-end gap-3 sm:gap-4 transform-gpu w-[90vw] sm:w-auto max-w-full">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="space-y-1.5 w-full sm:w-[160px] min-w-0">
                    <label className="text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-widest px-1 truncate">Початк. дата</label>
                    <input 
                      type="date" 
                      value={customStart} 
                      onChange={(e) => setCustomStart(e.target.value)}
                      className="flex h-10 w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white/90 dark:bg-zinc-950/90 px-2 sm:px-3 py-2 text-[13px] sm:text-sm shadow-sm transition-colors placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-950 dark:focus-visible:ring-zinc-300 dark:text-zinc-100"
                    />
                  </div>
                  <div className="space-y-1.5 w-full sm:w-[160px] min-w-0">
                    <label className="text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-widest px-1 truncate">Кінцева дата</label>
                    <input 
                      type="date" 
                      value={customEnd} 
                      onChange={(e) => setCustomEnd(e.target.value)}
                      className="flex h-10 w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white/90 dark:bg-zinc-950/90 px-2 sm:px-3 py-2 text-[13px] sm:text-sm shadow-sm transition-colors placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-950 dark:focus-visible:ring-zinc-300 dark:text-zinc-100"
                    />
                  </div>
                </div>
                <Button onClick={applyCustomPeriodAndFetch} className="w-full sm:w-auto h-10 px-6 font-semibold shadow-sm shrink-0">
                  Застосувати
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="pb-16 px-4 sm:px-6 max-w-[1800px] mx-auto min-h-screen">
          <ScrollArea className="w-full pb-6" type="hover">
            {loading ? (
              <div 
                className={`flex gap-6 items-start flex-col w-full p-4 pb-8 ${
                  period === 'custom' 
                    ? 'md:flex-row md:flex-wrap md:w-full' 
                    : 'md:flex-row md:flex-nowrap md:w-max'
                }`}
              >
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex flex-col gap-5 w-full sm:w-[300px] lg:w-[240px] xl:w-[280px] 2xl:w-[320px] shrink-0">
                    <div className="flex flex-col mb-6 px-1 shrink-0">
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-8 w-16 rounded-md" />
                        <div className="h-px flex-1 bg-gradient-to-r from-zinc-200 to-transparent dark:from-zinc-800 dark:to-transparent" />
                      </div>
                      <Skeleton className="h-4 w-28 mt-1.5 ml-0.5 rounded-sm" />
                    </div>
                    <div className="flex flex-col gap-5">
                      <ScheduleCardSkeleton />
                      <ScheduleCardSkeleton />
                      <ScheduleCardSkeleton />
                      <ScheduleCardSkeleton />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div 
                className={`flex gap-6 items-start flex-col w-full p-4 pb-8 ${
                  period === 'custom' 
                    ? 'md:flex-row md:flex-wrap md:w-full' 
                    : 'md:flex-row md:flex-nowrap md:w-max'
                }`}
              >
              {gridDates.map((dateStr) => {
                const dayLessons = groupedLessons[dateStr] || [];
                const [dayStr, datePart] = formatUADateHeader(dateStr);
                
                return (
                  <div key={dateStr} className="flex flex-col gap-5 w-full sm:w-[300px] lg:w-[240px] xl:w-[280px] 2xl:w-[320px] shrink-0">
                    
                    <div className="flex flex-col mb-6 px-1 shrink-0 group">
                      <div className="flex items-center gap-3">
                        <h2 className="text-3xl font-black text-zinc-900 dark:text-zinc-100 tracking-tighter leading-none uppercase">
                          {dayStr}
                        </h2>
                        <div className="h-px flex-1 bg-gradient-to-r from-zinc-200 to-transparent dark:from-zinc-800 dark:to-transparent transition-opacity group-hover:opacity-60" />
                      </div>
                      <span className="text-[12px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-widest mt-1.5 block ml-0.5">
                        {datePart}
                      </span>
                    </div>

                    {dayLessons.length === 0 ? (
                      <div className="flex items-center justify-center py-5 rounded-xl bg-zinc-50 dark:bg-zinc-900/30 border border-zinc-200/60 dark:border-zinc-800/40 text-zinc-400 dark:text-zinc-500 font-medium text-sm shadow-sm ring-1 ring-zinc-200/60 dark:ring-zinc-800">
                        Немає занять
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {dayLessons.map((lesson, i) => {
                          const isOnline = (lesson.auditory || "").toLowerCase().includes("дист");
                          
                          return (
                            <Card key={i} className={`border-none shadow-sm dark:bg-zinc-900/50 overflow-hidden hover:shadow-md transition-all duration-300 ${getCardGlowClass(lesson.type)}`}>
                              <CardContent className="p-3 md:p-4 flex flex-col gap-2.5">
                                
                                <div className="flex items-end justify-between border-b border-zinc-100 dark:border-zinc-800/60 pb-2.5">
                                  <div className="font-bold text-[15px] tracking-tight text-zinc-900 dark:text-zinc-100 leading-none">
                                    {lesson.time}
                                  </div>
                                  {lesson.type && (
                                    <Badge 
                                      variant={getTypeColorOption(lesson.type) === "none" ? "outline" : "default"} 
                                      colorOption={getTypeColorOption(lesson.type)}
                                      className="tracking-wide"
                                    >
                                      {lesson.type}
                                    </Badge>
                                  )}
                                </div>
                                
                                <div className="mt-1">
                                  <h3 className="font-semibold text-[15px] text-zinc-900 dark:text-zinc-100 leading-snug">
                                    {lesson.subject}
                                  </h3>
                                </div>

                                <div className="flex items-center gap-2 mt-0.5">
                                  {lesson.auditory && lesson.auditory !== "—" && (
                                    <Badge variant="secondary" className="font-medium px-2 py-0.5 text-xs inline-flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700">
                                      {isOnline ? (
                                        <Video className="w-3.5 h-3.5 opacity-70" />
                                      ) : (
                                        <MapPin className="w-3.5 h-3.5 opacity-70" />
                                      )}
                                      <span>{isOnline ? 'Дист.' : lesson.auditory}</span>
                                    </Badge>
                                  )}
                                </div>

                              </CardContent>
                            </Card>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              </div>
            )}
            <ScrollBar orientation="horizontal" className="hidden sm:flex" />
          </ScrollArea>

          <div className="mt-10 sm:mt-14 w-full">
            <div className="flex items-center gap-3 mb-6 px-1">
              <h2 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-zinc-100 tracking-tight">
                Інформація про предмети та викладачів
              </h2>
            </div>
            
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Card key={i} className="border-none shadow-sm dark:bg-zinc-900/50 overflow-hidden ring-1 ring-zinc-200/60 dark:ring-zinc-800">
                    <CardContent className="p-4 flex flex-col gap-2">
                      <Skeleton className="h-6 w-20 rounded-md" />
                      <Skeleton className="h-4 w-full mt-2" />
                      <Skeleton className="h-4 w-4/5" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : legend.length === 0 ? (
              <div className="flex items-center justify-center py-10 rounded-2xl bg-zinc-50 dark:bg-zinc-900/30 border border-zinc-200/60 dark:border-zinc-800/40 text-zinc-400 dark:text-zinc-500 font-medium text-sm shadow-sm ring-1 ring-zinc-200/60 dark:ring-zinc-800">
                Немає інформації про предмети
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
                {legend.map((item, i) => (
                  <Card key={i} className="border-none shadow-sm dark:bg-zinc-900/50 overflow-hidden hover:shadow-md transition-all duration-300 ring-1 ring-zinc-200/60 dark:ring-zinc-800 hover:ring-zinc-300 dark:hover:ring-zinc-700 bg-white/50 dark:bg-zinc-900/40 backdrop-blur-sm">
                    <CardContent className="p-4 sm:p-5 flex flex-col gap-2.5">
                      <div className="inline-flex w-max">
                        <Badge variant="secondary" className="font-bold text-sm px-2.5 py-0.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border-none">
                          {item.shortName}
                        </Badge>
                      </div>
                      <p className="text-[13px] sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed font-medium">
                        {formatLegendText(item.fullName)}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

        </div>
      </ScrollArea>
    </div>
  );
}
