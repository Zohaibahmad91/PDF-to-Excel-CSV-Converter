import React, { useState, useEffect } from 'react';

export const Loader = ({ message }: { message: string }) => {
    const [progress, setProgress] = useState(10); // Start at a small value to feel instant

    useEffect(() => {
        // This interval simulates the progress of a long-running task.
        const interval = setInterval(() => {
            setProgress(prev => {
                // Once it reaches 95%, it stops, waiting for the task to complete.
                if (prev >= 95) {
                    clearInterval(interval);
                    return 95;
                }
                // The progress simulation slows down as it nears the end.
                const increment = prev < 80 ? 2 : 1;
                return Math.min(prev + increment, 95);
            });
        }, 100);

        // Cleanup function to clear the interval when the component unmounts.
        return () => {
            clearInterval(interval);
        };
    }, []);

    return (
        <div className="absolute inset-0 bg-slate-800/60 backdrop-blur-sm flex items-center justify-center z-50 rounded-2xl p-4">
            <div className="w-full max-w-md flex flex-col items-center gap-3">
                <p className="text-brand-light font-medium text-lg text-center">{message}</p>
                <div className="w-full bg-slate-700 rounded-full h-2.5">
                    <div
                        className="bg-brand-primary h-2.5 rounded-full transition-all duration-300 ease-linear"
                        style={{ width: `${progress}%` }}
                    ></div>
                </div>
                 <p className="text-slate-400 font-mono text-sm">{progress}%</p>
            </div>
        </div>
    );
};