interface NFTItem {
    nftCollection: string
    id: string
    owner: string
    creator: string
    pick: boolean
    hide: boolean
    onChain: boolean
}

interface NFTMetaData {
    nftCollection: string
    id: string
    metaHash: string
    reacts?: (string)[]
    views?: number
    favs?: number
    name: string
    description: string
    image: string
    coverImage: string
    externalSite?: string
    attributes: Attribute[]
    updatedBlockNum?: Number
    error?: string
    network: string
}

interface NFTMarketData {
    nftCollection: string
    id: string
    acceptedToken: string
    price: number
    owner: string
    saleType: string
    multiple: boolean
    expiredTime: number
    updatedBlockNum?: number
    isDigital?: boolean
    isCopyright?: boolean
    isRight?: boolean
}

interface NFTOrderbook {
    nftCollection: string,
    id: string,
    type: string,
    acceptedToken: string,
    price: number,
    owner: string,
    bidders?: Bid[]
    startTime?: number,
    endTime?: number,
    created: number,
    updatedBlockNum: number,
}