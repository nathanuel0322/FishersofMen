import React, { useCallback, useState } from "react";
import { ActivityIndicator, Modal, Pressable, Text, TouchableOpacity, View } from "react-native";
import { supabase } from "@/supabase";
import { colorSet } from "./GlobalStyles";
import { toastError, toastSuccess } from "./GlobalFunctions";

export type ReportTarget = { type: "post" | "comment" | "user"; id: string | number; label: string };

const REASONS = ["Spam", "Harassment or hate", "Sexual or violent content", "False information", "Something else"];

// Usage: const { openReport, reportModal } = useReport(); ...render {reportModal}; openReport({ type, id, label })
// Reports are stored by the report_content RPC and reviewed in the Supabase dashboard (and by church admins
// for content in their church).
export function useReport() {
    const [target, setTarget] = useState<ReportTarget | null>(null);
    const [sending, setSending] = useState(false);

    const submit = async (reason: string) => {
        if (!target || sending) return;
        setSending(true);
        const { error } = await supabase.rpc("report_content", {
            target_type: target.type,
            target_id: String(target.id),
            reason,
        });
        setSending(false);
        if (error) {
            console.error("Error reporting:", error);
            toastError(error.message || "Couldn't send the report, please try again.");
            return;
        }
        setTarget(null);
        toastSuccess("Thanks — we'll review this report.");
    };

    const reportModal = (
        <Modal visible={!!target} transparent animationType="fade" onRequestClose={() => setTarget(null)}>
            <Pressable className="flex-1 justify-end" style={{ backgroundColor: "rgba(0,0,0,0.6)" }} onPress={() => setTarget(null)}>
                <Pressable className="rounded-t-3xl px-6 pt-6 pb-12 gap-2" style={{ backgroundColor: colorSet.neutral12 }}>
                    <Text className="text-white text-xl font-semibold">Report {target?.label}</Text>
                    <Text className="text-secondary6 mb-2">Why are you reporting this?</Text>
                    {sending ? (
                        <ActivityIndicator className="my-8" color="white" />
                    ) : (
                        REASONS.map((reason) => (
                            <TouchableOpacity
                                key={reason}
                                className="rounded-xl px-4 py-4"
                                style={{ backgroundColor: colorSet.neutral11 }}
                                onPress={() => submit(reason)}
                            >
                                <Text className="text-white text-base">{reason}</Text>
                            </TouchableOpacity>
                        ))
                    )}
                    <TouchableOpacity className="items-center py-3 mt-1" onPress={() => setTarget(null)}>
                        <Text className="text-secondary6 text-base">Cancel</Text>
                    </TouchableOpacity>
                </Pressable>
            </Pressable>
        </Modal>
    );

    const openReport = useCallback((next: ReportTarget) => setTarget(next), []);
    return { openReport, reportModal };
}
