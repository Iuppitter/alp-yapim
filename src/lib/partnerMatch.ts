interface Named {
    title: string;
}

const simplify = (name: string) => name.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]/gu, "");

// Projede iş ortağı seçilmemişse adından bulur: "Saray Muhallebi" ile "Saray Muhallebicisi", "İstinyepark Teras" ile "İstinye Park Teras".
export function findPartnerByName<T extends Named>(projectTitle: string, partners: T[]): T | undefined {
    const project = simplify(projectTitle);
    return partners.find((partner) => {
        const name = simplify(partner.title ?? "");
        return Math.min(name.length, project.length) >= 5 && (name.startsWith(project) || project.startsWith(name));
    });
}
