import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/iot/Dashboard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Controle Climático IoT — ESP32-S3" },
      { name: "description", content: "Monitoramento e controle remoto do ar-condicionado via ESP32-S3." },
      { property: "og:title", content: "Controle Climático IoT — ESP32-S3" },
      { property: "og:description", content: "Monitoramento e controle remoto do ar-condicionado via ESP32-S3." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});
