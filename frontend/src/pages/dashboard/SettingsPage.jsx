import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Smartphone,
  ShieldAlert,
  Server,
  Webhook,
  Send,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Button,
  Spinner,
  Reveal,
  AddToHomeScreenPrompt,
} from "../../components/ui";
import { authApi } from "../../api";
import { useAuthStore } from "../../stores";
import {
  isPushSupported,
  isIosWithoutStandalone,
  getNotificationPermissionState,
  subscribeUserToPush,
  sendTestPushNotification,
} from "../../utils/pushNotifications";
import toast from "react-hot-toast";

const DEFAULT_PREFS = {
  notifyNewOrders: true,
  notifyWithdrawals: true,
  notifySystemAlerts: false,
  smsAlerts: false,
};

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { user, isAdmin } = useAuthStore();

  const { data: profileResponse, isLoading } = useQuery({
    queryKey: ["auth", "profile"],
    queryFn: () => authApi.getProfile(),
  });

  const [localOverrides, setLocalOverrides] = useState({});
  const [pushState, setPushState] = useState(() =>
    getNotificationPermissionState(),
  );
  const [enablingPush, setEnablingPush] = useState(false);
  const [testingPush, setTestingPush] = useState(false);

  const iosNeedsHomeScreen = isIosWithoutStandalone();
  const pushSupported = isPushSupported();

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

  const handleEnablePush = async () => {
    setEnablingPush(true);
    try {
      await subscribeUserToPush(user?.phone || null, user?.role || "agent");
      setPushState(getNotificationPermissionState());
      toast.success("Push notifications enabled on this device");
    } catch (error) {
      setPushState(getNotificationPermissionState());
      toast.error(error?.message || "Could not enable push notifications.");
    } finally {
      setEnablingPush(false);
    }
  };

  const handleTestPush = async () => {
    setTestingPush(true);
    try {
      const res = await sendTestPushNotification();
      toast.success(res?.message || "Test notification sent");
    } catch (error) {
      toast.error(error?.message || "Could not send test notification.");
    } finally {
      setTestingPush(false);
    }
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
        <AddToHomeScreenPrompt
          storageKey={isAdmin() ? "settings_admin" : "settings_agent"}
          startPath={isAdmin() ? "/admin" : "/dashboard"}
          appName={
            isAdmin()
              ? "DataGuy Admin"
              : user?.shopName
              ? `${user.shopName} Portal`
              : "DataGuy Portal"
          }
          shortName={isAdmin() ? "DG Admin" : "DataGuy"}
          title={
            isAdmin()
              ? "Install Admin Portal on Home Screen"
              : "Install Agent Dashboard on Home Screen"
          }
          description="Required for push notifications on iPhone, and gives one-tap access on Android and desktop."
          allowDismiss={false}
        />

        <Reveal as={Card}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg font-medium">
              <Bell className="w-4 h-4 text-black" />
              Browser Push Notifications
            </CardTitle>
            <CardDescription>
              Connect this device to receive live alerts for orders, deliveries, and payouts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 bg-[#F0F1FA] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-medium text-sm text-black">Device Status</p>
                  {iosNeedsHomeScreen ? (
                    <Badge variant="warning">Install Required</Badge>
                  ) : !pushSupported ? (
                    <Badge variant="secondary">Unsupported</Badge>
                  ) : pushState === "granted" ? (
                    <Badge variant="success">Enabled</Badge>
                  ) : pushState === "denied" ? (
                    <Badge variant="danger">Blocked</Badge>
                  ) : (
                    <Badge variant="secondary">Not Enabled</Badge>
                  )}
                </div>
                <p className="text-xs text-[#686E7E] mt-1">
                  {iosNeedsHomeScreen
                    ? "On iPhone, tap Share then Add to Home Screen, open the installed DataGuy app, and enable notifications there."
                    : !pushSupported
                    ? "This browser does not support Web Push notifications."
                    : pushState === "denied"
                    ? "Notifications are blocked in your browser site settings. Allow notifications for this site, then refresh."
                    : pushState === "granted"
                    ? "This browser is permitted to receive alerts. Use Sync or Send Test to verify delivery."
                    : "Turn on browser alerts to get instant updates on this device."}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleEnablePush}
                  disabled={enablingPush || (!pushSupported && !iosNeedsHomeScreen)}
                >
                  {enablingPush
                    ? "Enabling..."
                    : pushState === "granted"
                    ? "Sync Device"
                    : "Enable Alerts"}
                </Button>
                {pushState === "granted" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleTestPush}
                    disabled={testingPush}
                  >
                    <Send className="w-3.5 h-3.5" />
                    {testingPush ? "Sending..." : "Send Test"}
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Reveal>

        <Reveal as={Card} delay={60}>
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
                desc: "Receive notifications when a new order is placed or delivered.",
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
          <Reveal as={Card} delay={120}>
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
