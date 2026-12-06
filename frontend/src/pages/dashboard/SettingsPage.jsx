import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, Smartphone, ShieldAlert, Server, Webhook } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Spinner,
  Reveal,
} from "../../components/ui";
import { authApi } from "../../api";
import { useAuthStore } from "../../stores";
import toast from "react-hot-toast";

const DEFAULT_PREFS = {
  notifyNewOrders: true,
  notifyWithdrawals: true,
  notifySystemAlerts: false,
  smsAlerts: false,
};

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { isAdmin } = useAuthStore();

  const { data: profileResponse, isLoading } = useQuery({
    queryKey: ["auth", "profile"],
    queryFn: () => authApi.getProfile(),
  });

  const [localOverrides, setLocalOverrides] = useState({});

  const preferences = {
    ...DEFAULT_PREFS,
    ...(profileResponse?.data?.user?.preferences || {}),
    ...localOverrides,
  };

  const updatePreferencesMutation = useMutation({
    mutationFn: (newPrefs) => authApi.updatePreferences(newPrefs),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["auth", "profile"] });
      toast.success("Preferences updated successfully");
    },
    onError: () => {
      toast.error("Failed to update preferences");
    },
  });

  const handleToggle = (key) => {
    const newPrefs = { ...preferences, [key]: !preferences[key] };
    setLocalOverrides((prev) => ({ ...prev, [key]: newPrefs[key] }));
    updatePreferencesMutation.mutate(newPrefs);
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
          Account
        </p>
        <h1 className="text-3xl font-normal tracking-[-0.03em] text-black mt-1">
          Settings
        </h1>
        <p className="text-sm text-[#686E7E] mt-1">
          Manage your notification preferences and platform status.
        </p>
      </div>

      <div className="grid gap-6">
        <Reveal as={Card}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg font-medium">
              <Bell className="w-4 h-4 text-black" />
              Notification Preferences
            </CardTitle>
            <CardDescription>
              Choose which alerts you receive and how they reach you.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                key: "notifyNewOrders",
                title: "New Order Alerts",
                desc: "Receive notifications when a new order is placed.",
              },
              {
                key: "notifyWithdrawals",
                title: "Withdrawal Updates",
                desc: "Get notified when withdrawal requests are processed.",
              },
              {
                key: "smsAlerts",
                title: "SMS Alerts",
                desc: "Receive critical account alerts via SMS.",
                icon: Smartphone,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between p-4 bg-[#F0F1FA] rounded-2xl"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      {Icon && <Icon className="w-4 h-4 text-[#686E7E]" />}
                      <p className="font-medium text-sm text-black">
                        {item.title}
                      </p>
                    </div>
                    <p className="text-xs text-[#686E7E] mt-0.5">{item.desc}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={preferences[item.key]}
                      onChange={() => handleToggle(item.key)}
                      disabled={updatePreferencesMutation.isPending}
                    />
                    <div className="w-11 h-6 bg-[#D5D8E5] rounded-full peer peer-checked:bg-black after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full" />
                  </label>
                </div>
              );
            })}
          </CardContent>
        </Reveal>

        {isAdmin() && (
          <Reveal as={Card} delay={80}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg font-medium">
                <Server className="w-4 h-4 text-black" />
                Platform Configuration
              </CardTitle>
              <CardDescription>
                Environment-controlled API integrations and maintenance state.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="p-4 bg-[#F0F1FA] rounded-2xl flex justify-between items-start gap-4">
                <div className="flex gap-3">
                  <Webhook className="w-4 h-4 text-[#686E7E] mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-sm text-black">
                      Hubnet API Integration
                    </p>
                    <p className="text-xs text-[#686E7E] mt-0.5">
                      Connection status for wholesale data delivery.
                    </p>
                  </div>
                </div>
                <Badge variant="success">Active</Badge>
              </div>

              <div className="p-4 bg-[#F0F1FA] rounded-2xl">
                <div className="flex justify-between items-start gap-4">
                  <div className="flex gap-3">
                    <ShieldAlert className="w-4 h-4 text-[#686E7E] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-sm text-black">
                        Maintenance Mode
                      </p>
                      <p className="text-xs text-[#686E7E] mt-0.5">
                        Suspends storefront purchases and public order routes.
                      </p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-not-allowed opacity-50 shrink-0">
                    <input type="checkbox" className="sr-only peer" disabled />
                    <div className="w-11 h-6 bg-[#D5D8E5] rounded-full" />
                  </label>
                </div>
                <p className="text-[11px] font-mono text-[#686E7E] mt-3 text-right">
                  Managed via server environment config
                </p>
              </div>
            </CardContent>
          </Reveal>
        )}
      </div>
    </div>
  );
}
