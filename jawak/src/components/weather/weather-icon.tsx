import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, CircleHelp, Moon, Sun } from "lucide-react";
import { describeWeatherCode } from "@/lib/weather/codes";

export function WeatherIcon({ code, isDay = true, className = "size-6" }: { code: number | null; isDay?: boolean | null; className?: string }) {
  const { icon, ar } = describeWeatherCode(code);
  const props = { className, strokeWidth: 1.7, "aria-label": ar, role: "img" as const };
  switch (icon) {
    case "clear":
      return isDay === false ? <Moon {...props} className={`${className} text-sky-300`} /> : <Sun {...props} className={`${className} text-sun-400`} />;
    case "partly":
      return <CloudSun {...props} className={`${className} text-sky-400`} />;
    case "cloudy":
      return <Cloud {...props} className={`${className} text-slate-400`} />;
    case "fog":
      return <CloudFog {...props} className={`${className} text-slate-400`} />;
    case "drizzle":
      return <CloudDrizzle {...props} className={`${className} text-sky-500`} />;
    case "rain":
      return <CloudRain {...props} className={`${className} text-sky-600`} />;
    case "snow":
      return <CloudSnow {...props} className={`${className} text-sky-300`} />;
    case "storm":
      return <CloudLightning {...props} className={`${className} text-amber-500`} />;
    default:
      return <CircleHelp {...props} className={`${className} text-muted`} />;
  }
}
