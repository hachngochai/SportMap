"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { FeedbackContext } from "./contract";
import { feedbackLaunchEvent } from "./launch-request";

const FeedbackLauncher = dynamic(() => import("./launcher").then(module => module.FeedbackLauncher),{ssr:false});

export function FeedbackHost(props: {
  boundary:string|null; member:boolean; palette:FeedbackContext["palette"]; version:string;
}) {
  const path = usePathname();
  const [launch,setLaunch] = useState<{path:string;trigger:HTMLElement|null}|null>(null);
  useEffect(() => {
    const onOpen = (event: Event) => {
      setLaunch({path:location.pathname,trigger:(event as CustomEvent<HTMLElement|null>).detail});
    };
    window.addEventListener(feedbackLaunchEvent,onOpen);
    return () => window.removeEventListener(feedbackLaunchEvent,onOpen);
  }, []);
  useEffect(() => {
    if (launch && path !== launch.path) setLaunch(null);
  }, [path,launch]);
  return launch && launch.path === path &&
    <FeedbackLauncher {...props} path={launch.path} returnFocus={launch.trigger} onClose={() => setLaunch(null)}/>;
}
