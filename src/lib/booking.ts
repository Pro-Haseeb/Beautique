export function intervalsOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) {
  return aStart < bEnd && bStart < aEnd;
}

export function calculateTotals(items: Array<{price: number; durationMin: number}>) {
  return items.reduce((total,item)=>({price:total.price+item.price,durationMin:total.durationMin+item.durationMin}),{price:0,durationMin:0});
}

export function timeToMinutes(time:string) {
  const [hours,minutes]=time.split(":").map(Number);
  return hours*60+minutes;
}

export function isPastAppointment(start: Date, now = new Date()) {
  return start.getTime() <= now.getTime();
}

export function isWithinAdvanceWindow(start: Date, now = new Date(), days = 90) {
  return start.getTime() <= now.getTime()+days*86400000;
}

export function meetsChangePolicy(start: Date, now = new Date(), minimumHours = 24) {
  return start.getTime()-now.getTime() >= minimumHours*60*60*1000;
}

export function isTimeWithinWindow(startMinutes:number,endMinutes:number,windowStart:number,windowEnd:number) {
  return startMinutes >= windowStart && endMinutes <= windowEnd;
}

export function isBreakOverlap(start: Date,end: Date,breakStart: Date,breakEnd: Date) {
  return intervalsOverlap(start,end,breakStart,breakEnd);
}
