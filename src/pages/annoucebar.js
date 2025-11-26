import { useState, useEffect } from "react";

function AnnouncementBar() {
  const [visible, setVisible] = useState(true);
  const [message, setMessage] = useState("Fetching weather...");

  useEffect(() => {
    async function fetchWeather() {
      try {
        // Replace "Pune" with any default city or make it dynamic
        const res = await fetch("http://localhost:5000/weather/Pune");
        const data = await res.json();

        if (data && data.temperature) {
          setMessage(
            `🌤 Weather in ${data.city}: ${data.temperature}°C, ${data.description}`
          );
        } else {
          setMessage("⚠️ Unable to fetch weather.");
        }
      } catch (err) {
        console.error("Error fetching weather:", err);
        setMessage("⚠️ Unable to fetch weather.");
      }
    }

    fetchWeather();

    // Refresh weather every 10 minutes
    const interval = setInterval(fetchWeather, 600000);
    return () => clearInterval(interval);
  }, []);

  if (!visible) return null;

  return (
    <div className="bg-gradient-to-r from-blue-100 to-teal-100 text-gray-800 py-2 px-4 relative overflow-hidden shadow-md rounded-b-md">
      <button
        onClick={() => setVisible(false)}
        className="absolute right-3 top-1 text-gray-600 hover:text-gray-900 z-10 text-xl font-bold"
        aria-label="Close announcement"
      >
        &times;
      </button>
      <div className="whitespace-nowrap animate-marquee font-medium">
        {message}
      </div>

      <style jsx>{`
        .animate-marquee {
          display: inline-block;
          padding-left: 100%;
          animation: marquee 20s linear infinite;
        }
        @keyframes marquee {
          0% {
            transform: translateX(0%);
          }
          100% {
            transform: translateX(-100%);
          }
        }
      `}</style>
    </div>
  );
}

export default AnnouncementBar;
