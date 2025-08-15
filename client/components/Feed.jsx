import { useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { Text, TouchableOpacity, View } from "react-native";

export default function Feed() {
    const [cards, setCards] = useState([]);
    const [filter, setFilter] = useState("New")

    useEffect(() => {
        const fetchCards = async () => {
            const { data, error } = await supabase.from("posts").select("*").order("created_at", { ascending: false }).limit(10)
            if (error) {
                console.error(error)
            } else {
                console.log("posts data: ", data)
                setCards(data)
            }
        };
    
        fetchCards();
    
        supabase.channel('room1')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, async payload => {
                console.log('Change received!', payload)
                await fetchCards();
            })
            .subscribe()
    }, [])

    return (
        <View className="w-full">
            <View className="!flex-row justify-between !items-center gap-[1vw] my-[8vh]">
                {["New", "Top"].map((tab, index) => (
                    <TouchableOpacity key={index} className="px-3 rounded-full" onPress={() => setFilter(tab)} style={{
                        backgroundColor: filter === tab ? "#1682FD" : "#EAEAEA", color: filter === tab ? "white" : "#808080"
                    }}>
                        <Text>{tab}</Text>
                    </TouchableOpacity>
                ))}
            </View>
            <View className="gap-[5vh]">
                {cards
                    // if filter is New, sort by date in descending order (supabase returns "created_at" as timestamptz)
                    // if filter is Top, sort by likes in descending order

                    .sort((a, b) =>
                        filter === "New" ?
                            new Date(b.created_at) - new Date(a.created_at) :
                            filter === "Top" ?
                                b.likes - a.likes :
                                filter === "Hot" &&
                                    b.views - a.views
                    )
                    .map((card, index) => (
                        <View key={index} className="flex flex-col gap-[1.5vh] customshadow p-6 !items-start rounded-md w-full">
                            <View className="!flex-row justify-between w-full">
                                <View className="gap-[1vw] !flex-row items-center forumicontext">
                                    <img src={card.user_pfp} className="h-[8vh]" alt="Profile"
                                        onError={(e) => {
                                            e.target.onerror = null;
                                            e.target.src="https://cdn-icons-png.flaticon.com/512/64/64572.png"
                                        }} 
                                    />
                                    <View className="flex flex-col !items-start">
                                        <Text>{card.user_name}</Text>
                                        <Text className="text-xs" style={{ color: GlobalStyles.subtitle }}>{formatDistanceToNow(new Date(card.created_at), { addSuffix: true })}</Text>
                                    </View>
                                </View>
                                {/* <TouchableOpacity>
                                    <BsThreeDotsVertical size={20} color={GlobalStyles.subtitle} />
                                </TouchableOpacity> */}
                            </View>
                            <Text className="font-bold text-left">{card.title}</Text>
                            <Text className="text-left">{card.body}</Text>
                            <View className="!flex-row justify-between w-full carddiv !items-start">
                                <View className="!items-start gap-[1vw]">
                                    {card.tags.map((tag, index) => (
                                        <View style={{ color: GlobalStyles.subtitle, backgroundColor: GlobalStyles.background }}
                                            className="rounded-md px-3 py-1 text-sm" key={index}
                                        >{tag}</View>
                                    ))}
                                </View>
                                <View className="!flex-row gap-[1vw] forumicons">
                                    <View className="!flex-row text-[#808080] justify-center gap-[0.25vw]">
                                        <IoEyeOutline /> 
                                        <Text>{card.views}</Text>
                                    </View>
                                    <View className="!flex-row text-[#808080] justify-center gap-[0.25vw]">
                                        <GoComment />
                                        <Text>{card.comments.length}</Text>
                                    </View>
                                    <View className="!flex-row text-[#808080] justify-center gap-[0.25vw]">
                                        <FaRegThumbsUp />
                                        <Text>{card.likes}</Text>
                                    </View>
                                </View>
                            </View>
                        </View>
                    ))
                }
            </View>
        </View>
    )
}