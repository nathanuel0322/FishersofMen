import { useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { TouchableOpacity, View } from "react-native";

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
                        {tab}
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
                                    <div className="flex flex-col !items-start">
                                        <p>{card.user_name}</p>
                                        <p className="text-xs" style={{ color: GlobalStyles.subtitle }}>{formatDistanceToNow(new Date(card.created_at), { addSuffix: true })}</p>
                                    </div>
                                </View>
                                <TouchableOpacity>
                                    <BsThreeDotsVertical size={20} color={GlobalStyles.subtitle} />
                                </TouchableOpacity>
                            </View>
                            <p className="font-bold text-left">{card.title}</p>
                            <p className="text-left">{card.body}</p>
                            <div className="!flex-row justify-between w-full carddiv !items-start">
                                <div className="!items-start gap-[1vw]">
                                    {card.tags.map((tag, index) => (
                                        <div style={{ color: GlobalStyles.subtitle, backgroundColor: GlobalStyles.background }}
                                            className="rounded-md px-3 py-1 text-sm" key={index}
                                        >{tag}</div>
                                    ))}
                                </div>
                                <div className="!flex-row gap-[1vw] forumicons">
                                    <div className="!flex-row text-[#808080] justify-center gap-[0.25vw]">
                                        <IoEyeOutline /> 
                                        <p>{card.views}</p>
                                    </div>
                                    <div className="!flex-row text-[#808080] justify-center gap-[0.25vw]">
                                        <GoComment />
                                        <p>{card.comments.length}</p>
                                    </div>
                                    <div className="!flex-row text-[#808080] justify-center gap-[0.25vw]">
                                        <FaRegThumbsUp />
                                        <p>{card.likes}</p>
                                    </div>
                                </div>
                            </div>
                        </View>
                    ))
                }
            </View>
        </View>
    )
}