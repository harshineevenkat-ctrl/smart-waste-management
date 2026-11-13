'use client';

import { useEffect, useState } from 'react';

// Address of the Python model service (runs on the same laptop)
const API = process.env.NEXT_PUBLIC_WASTE_API ?? 'http://127.0.0.1:8000';

export interface LiveHardware {
    serviceOnline: boolean; // the model service answers
    arduinoConnected: boolean; // the bridge is connected to the Arduino
}

export function useLiveHardware(): LiveHardware {
    const [live, setLive] = useState<LiveHardware>({ serviceOnline: false, arduinoConnected: false });

    useEffect(() => {
        let cancelled = false;

        const poll = async () => {
            try {
                const r = await fetch(`${API}/state`, { cache: 'no-store' });
                const data = r.ok ? await r.json() : null;
                if (!cancelled) {
                    setLive({ serviceOnline: Boolean(data), arduinoConnected: Boolean(data?.bridge_connected) });
                }
            } catch {
                if (!cancelled) setLive({ serviceOnline: false, arduinoConnected: false });
            }
        };

        poll();
        const timer = setInterval(poll, 3000);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, []);

    return live;
}
