import { useEffect, useRef, useState } from "react";
import { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from "react-native";
import { supabase } from "../../supabase";
import { RealtimeChannel } from "@supabase/supabase-js";

export default function Chat() {
    let myChannel: RealtimeChannel | null = null;
    const [isInitialLoad, setIsInitialLoad] = useState(true);
    const [messages, setMessages] = useState([]);
    const [error, setError] = useState("");
    const [loadingInitial, setLoadingInitial] = useState(true);
    const [isOnBottom, setIsOnBottom] = useState(false);
    const [newIncomingMessageTrigger, setNewIncomingMessageTrigger] = useState(null);
    const [unviewedMessageCount, setUnviewedMessageCount] = useState(0);

    useEffect(() => {
        getMessagesAndSubscribe();

        return () => {
            // Remove supabase channel subscription by useEffect unmount
            if (myChannel) {
                supabase.removeChannel(myChannel);
            }
        };
    }, []);

    useEffect(() => {
        // Effect to scroll to bottom on initial message load
        if (isInitialLoad) {
            setIsInitialLoad(false);
            scrollToBottom();
        }
    }, [messages]);

    const scrollToBottom = () => {
        if (!scrollRef.current) return;
        scrollRef.current.scrollToEnd({ animated: true });
    };

    const scrollRef = useRef<ScrollView | null>(null);
    // const onScroll = async ({ target }) => {
    const onScroll = async (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
        if (contentSize.height - contentOffset.y <= layoutMeasurement.height + 1) {
            setUnviewedMessageCount(0);
            setIsOnBottom(true);
        } else {
            setIsOnBottom(false);
        }

        //* Load more messages when reaching top
        if (contentOffset.y === 0) {
            // console.log("messages.length :>> ", messages.length);
            const { data, error } = await supabase
                .from("messages")
                .select()
                .range(messages.length, messages.length + 49)
                .order("id", { ascending: false });
            if (error) {
                setError(error.message);
                return;
            }
            contentOffset.y = 1;
            setMessages((prevMessages) => [...prevMessages, ...data]);
        }
    };

    useEffect(() => {
        if (!newIncomingMessageTrigger) return;

        if (newIncomingMessageTrigger.username === username) {
            scrollToBottom();
        } else {
            setUnviewedMessageCount((prevCount) => prevCount + 1);
        }
    }, [newIncomingMessageTrigger]);

    const handleNewMessage = (payload) => {
        setMessages((prevMessages) => [payload.new, ...prevMessages]);
        //* needed to trigger react state because I need access to the username state
        setNewIncomingMessageTrigger(payload.new);
    };

    const getInitialMessages = async () => {
        if (messages.length) return;

        const { data, error } = await supabase.from("messages").select().range(0, 49).order("id", { ascending: false });
        // console.log(`data`, data);

        setLoadingInitial(false);
        if (error) {
            setError(error.message);
            return;
        }

        setIsInitialLoad(true);
        setMessages(data);
        // scrollToBottom(); // not sure why this stopped working, meanwhile using useEffect that's listening to messages and isInitialLoad state.
    };

    const getMessagesAndSubscribe = async () => {
        setError("");

        await getInitialMessages();

        if (!myChannel) {
            // mySubscription = supabase
            // .from("messages")
            // .on("*", (payload) => {
            //   handleNewMessage(payload);
            // })
            // .subscribe();

            myChannel = supabase
                .channel("custom-all-channel")
                .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, (payload) => {
                    handleNewMessage(payload);
                })
                .subscribe();
        }
    };

    return (
        <View>
            <Text>Chat</Text>
            <ScrollView onScroll={onScroll} ref={scrollRef}></ScrollView>
        </View>
    );
}
