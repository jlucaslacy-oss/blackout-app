import type { useRouter } from "expo-router";

type Router = ReturnType<typeof useRouter>;
type TabHref = "/(tabs)/feed" | "/(tabs)/map" | "/(tabs)/sparks" | "/(tabs)/profile";

// The tabs live once, at the bottom of the root stack. From a screen stacked on
// top of them (party, someone's profile, a post…) a push to a tab route mounts a
// second copy of the tabs, which crashed the app. Pop back to the tabs instead.
export function goToTab(router: Router, href: TabHref) {
  if (router.canDismiss()) router.dismissTo(href);
  else router.navigate(href);
}

// Back that never dead-ends: a screen opened from a notification or a link
// (app was closed) has nothing behind it, so plain back() does nothing.
export function goBack(router: Router, fallback: TabHref = "/(tabs)/feed") {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
