interface ItemBarProps {
    title: string;
    count: number;
    heading?: boolean;
}

// Görselin üstündeki bilgi çubuğu; "group" sınıflı üst öğenin üstüne gelince siyaha döner.
// Ana sayfadaki projeler ve proje sayfasındaki fotoğraflar ortak kullanır.
export function ItemBar({ title, count, heading = false }: ItemBarProps) {
    // Fotoğraflar <button> içinde olduğundan orada yalnızca span geçerli.
    const Bar = heading ? "div" : "span";
    const Title = heading ? "h3" : "span";
    return (
        <Bar className="flex items-center justify-between py-1 px-2 border-b border-foreground bg-transparent text-foreground group-hover:bg-foreground group-hover:text-background transition-colors duration-150 font-['Helvetica','Arial',sans-serif]">
            <Title className="text-[10px] md:text-xs font-semibold uppercase truncate">
                {title}
            </Title>
            <span className="text-[10px] md:text-xs font-semibold flex-shrink-0 ml-4">
                ({count})
            </span>
        </Bar>
    );
}
