import { ethers } from "ethers";
import { NFTSync } from "../handlers/sync";
import { UserController } from "../../user/controller";
import { supportChainId } from "../contracts/providers";
import { getNFTContract } from "../contracts";
import { nftEventHandler } from "../handlers";
import { CollectionCacheController, CollectionsController, GasController, PaylableTokensController, NFTItemsController, NFTMetaDatasController, NFTOrderBookController, ActivitiesController } from "../controller";
import { ZeroAddress, getTransaction, nftContractDeploy, nftContractGasEstimate, toChecksumAddress, getIdByHash } from "../../utils/blockchain";
import { NFTMarketDatasController } from "../controller/nft";
import { Now, addToIpfs, getValidHttpUrl } from "../../utils";
import { NftActivityWebhook, NftMetadata } from "alchemy-sdk";
import { blockchainAPI } from "../api";

const BlockchainService = {
    createCollectionMetamask: async (data: any) => {
        const { name, slugurl, description, categori, url, pick, fee, twitter, discord, instagram, creator, address, userAddress, hash, handleCollectionImage, handleCoverImage } = data;
        const ca = getNFTContract(address);
        const _name = await ca.name();
        if (_name.toUpperCase() !== name?.toUpperCase()) {
            throw new Error("No contract creator");
        }
        const tx = await getTransaction(hash)
        if (tx) {
            if (tx?.from?.toUpperCase() != userAddress.toUpperCase()) {
                throw new Error("No contract creator");
            }
        } else {
            throw new Error("No contract creator");
        }

        const newCollectionData: Collection = {
            address: address,
            owner: creator,
            isLazyMint: false,
            fee: Number(fee),
            pick: pick === '1' ? true : false,
            error: '',
            category: categori.split(","),
            url: slugurl,
            metadata: {
                name: name,
                description: description,
                image: handleCollectionImage,
                coverImage: handleCoverImage,
                links: [
                    {
                        name: "website",
                        link: url,
                    },
                    {
                        name: "twitter",
                        link: twitter
                    },
                    {
                        name: "discord",
                        link: discord
                    },
                    {
                        name: "instagram",
                        link: instagram
                    },
                ]
            },
            created: Now(),
            items: 0,
            owners: 0,
            volume: 0,
            volumeJpy: 0,
            floor: 0,
            bestoffer: 0,
        };
        await CollectionsController.create(newCollectionData);
        await CollectionCacheController.create({
            address: address,
            items: 0,
            owners: 0,
            volume: 0,
            volumeJpy: 0,
            floor: 0,
            bestoffer: 0,
        })
        nftEventHandler(address);
    },

    createCollectionEmail: async (data: any) => {
        const { name, slugurl, description, categori, url, pick, fee, twitter, discord, instagram, creator, handleCollectionImage, handleCoverImage } = data;

        // let creatorInfo = await UserController.find({
        //     filter: {
        //         address: creator
        //     }
        // }) as any;
        // creatorInfo = creatorInfo[0];
        // let caAddress = null;

        // const privateKey = "admin";
        // const { gasPrice, gasFee } = await nftContractGasEstimate({ privateKey: privateKey, name: name });
        // await GasController.create({
        //     gasPrice: gasPrice,
        //     collectionGas: gasFee,
        //     chainId: supportChainId,
        //     lasttime: Now()
        // })
        // const balances = creatorInfo?.balances;
        // const ethBalance = balances?.find((b) => { return b.address === ZeroAddress })?.balance || 0;
        // if (Number(ethBalance) < Number(gasFee)) {
        //     throw new Error("out of gas")
        // }
        // const contract = await nftContractDeploy({ privateKey: privateKey, name: name });
        // caAddress = contract?.address;
        // if (!contract) throw new Error("deploy error");
        // //minus fee of creator
        // let newBalance = [], flag = false;
        // balances?.forEach(element => {
        //     if (element?.address != ZeroAddress) {
        //         newBalance.push(element)
        //     }
        //     else {
        //         newBalance.push({
        //             address: element?.address,
        //             name: element?.name,
        //             symbol: element?.symbol,
        //             decimals: element?.decimals,
        //             icon: element?.icon,
        //             balance: (Number(element?.balance) - Number(gasFee)).toString()
        //         })
        //         flag = true;
        //     }
        // });
        // if (!flag) {
        //     const tokenInfo = await PaylableTokensController.find({
        //         address: ZeroAddress
        //     });
        //     const token = tokenInfo[0];
        //     if (token) {
        //         newBalance.push({
        //             address: token?.address,
        //             name: token?.name,
        //             symbol: token?.symbol,
        //             decimals: token?.decimals,
        //             icon: token?.icon,
        //             balance: (0 - Number(gasFee)).toString()
        //         })
        //     }
        // }
        // await UserController.update({
        //     filter: { address: creator },
        //     update: { balances: newBalance }
        // })
        let caAddress = null;
        const result = await BlockchainService.calBalance(creator, name);
        if (result.state === "error") {
            throw new Error(result.message);
        } else {
            caAddress = result.message
        }
        const newCollectionData: Collection = {
            address: caAddress,
            owner: creator,
            isLazyMint: false,
            fee: Number(fee),
            pick: pick === '1' ? true : false,
            error: '',
            category: categori.split(","),
            url: slugurl,
            metadata: {
                name: name,
                description: description,
                image: handleCollectionImage,
                coverImage: handleCoverImage,
                links: [
                    {
                        name: "website",
                        link: url,
                    },
                    {
                        name: "twitter",
                        link: twitter
                    },
                    {
                        name: "discord",
                        link: discord
                    },
                    {
                        name: "instagram",
                        link: instagram
                    },
                ]
            },
            created: Now(),
            items: 0,
            owners: 0,
            volume: 0,
            volumeJpy: 0,
            floor: 0,
            bestoffer: 0,
        };
        await CollectionsController.create(newCollectionData);
        await CollectionCacheController.create({
            address: caAddress,
            items: 0,
            owners: 0,
            volume: 0,
            volumeJpy: 0,
            floor: 0,
            bestoffer: 0,
        })
        nftEventHandler(caAddress);
    },

    calBalance: async (creator: string, name: string) => {
        let creatorInfo = await UserController.find({
            filter: {
                address: creator
            }
        }) as any;
        creatorInfo = creatorInfo[0];

        const privateKey = "admin";
        const { gasPrice, gasFee } = await nftContractGasEstimate({ privateKey: privateKey, name: name });
        await GasController.create({
            gasPrice: gasPrice,
            collectionGas: gasFee,
            chainId: supportChainId,
            lasttime: Now()
        })
        const balances = creatorInfo?.balances;
        const ethBalance = balances?.find((b) => { return b.address === ZeroAddress })?.balance || 0;
        if (Number(ethBalance) < Number(gasFee)) {
            return { state: "error", message: "out of gas" }
        }
        const contract = await nftContractDeploy({ privateKey: privateKey, name: name });
        const caAddress = contract?.address;
        if (!contract) return { state: "error", message: "deploy error" }
        //minus fee of creator
        let newBalance = [], flag = false;
        balances?.forEach(element => {
            if (element?.address != ZeroAddress) {
                newBalance.push(element)
            }
            else {
                newBalance.push({
                    address: element?.address,
                    name: element?.name,
                    symbol: element?.symbol,
                    decimals: element?.decimals,
                    icon: element?.icon,
                    balance: (Number(element?.balance) - Number(gasFee)).toString()
                })
                flag = true;
            }
        });
        if (!flag) {
            const tokenInfo = await PaylableTokensController.find({
                address: ZeroAddress
            });
            const token = tokenInfo[0];
            if (token) {
                newBalance.push({
                    address: token?.address,
                    name: token?.name,
                    symbol: token?.symbol,
                    decimals: token?.decimals,
                    icon: token?.icon,
                    balance: (0 - Number(gasFee)).toString()
                })
            }
        }
        await UserController.update({
            filter: { address: creator },
            update: { balances: newBalance }
        })
        return {
            state: "success",
            message: caAddress
        };
    },

    lazyMintCreate: async (metaData: NFTMetaData, item: NFTItem, marketData: NFTMarketData, orderBook: NFTOrderbook, nftActive: Activity) => {
        console.log("lazyMintCreate  :: ");
        await BlockchainService.createNFTItemData(metaData, item);
        await BlockchainService.createNFTMarketData(marketData, orderBook);
        await BlockchainService.createNFTActive(nftActive);
        console.log("lazyMintCreate  :: success")
    },

    createNFTItemData: async (metaData: NFTMetaData, item: NFTItem) => {
        await NFTMetaDatasController.create({
            nftCollection: metaData.nftCollection,
            id: metaData.id,
            metaHash: metaData.metaHash,
            name: metaData.name,
            description: metaData.description,
            image: metaData.image,
            coverImage: metaData.coverImage,
            externalSite: metaData.externalSite,
            attributes: metaData.attributes,
            views: metaData.views,
            favs: metaData.favs,
            reacts: metaData.reacts,
            error: metaData.error,
            network: metaData.network
        });
        await NFTItemsController.create({
            id: item.id,
            nftCollection: item.nftCollection,
            owner: item.owner,
            creator: item.creator,
            pick: item.pick,
            onChain: item.onChain,
            hide: item.hide
        });
    },

    createNFTMarketData: async (marketData: NFTMarketData, orderBook: NFTOrderbook) => {
        await NFTMarketDatasController.create({
            nftCollection: marketData.nftCollection,
            id: marketData.id,
            acceptedToken: marketData.acceptedToken,
            price: marketData.price,
            saleType: marketData.saleType,
            owner: marketData.owner,
            expiredTime: marketData.expiredTime,
            isDigital: marketData.isDigital,
            isCopyright: marketData.isCopyright,
            isRight: marketData.isRight,
            updatedBlockNum: marketData.updatedBlockNum,
            multiple: marketData.multiple
        });
        await NFTOrderBookController.create({
            nftCollection: orderBook.nftCollection,
            id: orderBook.id,
            type: orderBook.type,
            acceptedToken: orderBook.acceptedToken,
            price: orderBook.price,
            owner: orderBook.owner,
            bidders: orderBook.bidders,
            startTime: orderBook.startTime,
            endTime: orderBook.endTime,
            created: orderBook.created,
            updatedBlockNum: orderBook.updatedBlockNum,
        })
    },

    createNFTActive: async (nftActive: Activity) => {
        await ActivitiesController.create({
            nftCollection: nftActive.nftCollection,
            tokenid: nftActive.tokenid,
            type: nftActive.type,
            params: nftActive.params
        });
    },

    createSaleNFT: async (collection: string, id: string, type: string, acceptedToken: string, price: number, owner: string, receipient: string, saleType: string) => {
        let collectionInfo = await CollectionCacheController.findOne({ address: collection.toUpperCase() }) as any;
        await ActivitiesController.create({
            nftCollection: collection?.toUpperCase(),
            tokenid: id,
            type: type,
            params: [
                {
                    type: "acceptedToken",
                    value: acceptedToken
                },
                {
                    type: "price",
                    value: price
                },
                {
                    type: "from",
                    value: owner
                },
                {
                    type: "to",
                    value: receipient
                },
                {
                    type: "created",
                    value: Now()
                }
            ]
        });
        const floor = collectionInfo?.floor || 0;
        if (saleType === "regular") {
            if (floor === 0 || price < floor) {
                await CollectionCacheController.update({
                    address: collection.toUpperCase()
                }, {
                    floor: price
                })
            }
        }
    }
}

export default BlockchainService;