const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("AetherGridREC", function () {
  async function deployFixture() {
    const [seller, buyer, admin] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("AetherGridREC");
    const contract = await Factory.deploy();
    await contract.waitForDeployment();
    return { contract, seller, buyer, admin };
  }

  it("preserves the legacy mint -> list -> buy whole flow", async function () {
    const { contract, seller, buyer } = await deployFixture();

    await expect(contract.connect(seller).mintREC(100))
      .to.emit(contract, "REC_Minted");

    const sellerRecsBefore = await contract.fetchUserRECs(seller.address);
    expect(sellerRecsBefore.length).to.equal(1);
    expect(sellerRecsBefore[0].energy).to.equal(100n);
    expect(sellerRecsBefore[0].availableEnergy).to.equal(100n);

    await expect(contract.connect(seller).listREC(1, ethers.parseEther("0.25")))
      .to.emit(contract, "REC_Listed");

    const listed = await contract.fetchListedRECs();
    expect(listed.length).to.equal(1);
    expect(listed[0].isListed).to.equal(true);
    expect(listed[0].pricePerUnit).to.equal(ethers.parseEther("0.25"));

    await expect(contract.connect(buyer)["buyREC(uint256)"](1, { value: ethers.parseEther("25") }))
      .to.emit(contract, "REC_Sold")
      .and.to.emit(contract, "REC_FractionSold")
      .withArgs(1, 2, seller.address, buyer.address, 100, ethers.parseEther("0.25"), ethers.parseEther("25"));

    const buyerRecs = await contract.fetchUserRECs(buyer.address);
    expect(buyerRecs.length).to.equal(1);
    expect(buyerRecs[0].owner).to.equal(buyer.address);
    expect(buyerRecs[0].totalEnergy).to.equal(100n);
    expect(buyerRecs[0].parentRecId).to.equal(1n);

    const sellerRecsAfter = await contract.fetchUserRECs(seller.address);
    expect(sellerRecsAfter.length).to.equal(0);

    const listedAfter = await contract.fetchListedRECs();
    expect(listedAfter.length).to.equal(0);
  });

  it("supports metadata-rich minting and partial purchases", async function () {
    const { contract, seller, buyer } = await deployFixture();

    await contract.connect(seller).mintREC(120, "Solar Ridge", "Rajasthan", "solar");
    await contract.connect(seller).listREC(1, ethers.parseEther("0.01"));

    await expect(contract.connect(buyer)["buyREC(uint256,uint256)"](1, 30, { value: ethers.parseEther("0.3") }))
      .to.emit(contract, "REC_FractionSold");

    const sellerRecs = await contract.fetchUserRECs(seller.address);
    expect(sellerRecs.length).to.equal(1);
    expect(sellerRecs[0].availableEnergy).to.equal(90n);
    expect(sellerRecs[0].plant).to.equal("Solar Ridge");
    expect(sellerRecs[0].location).to.equal("Rajasthan");
    expect(sellerRecs[0].sourceType).to.equal("solar");
    expect(sellerRecs[0].isListed).to.equal(true);

    const buyerRecs = await contract.fetchUserRECs(buyer.address);
    expect(buyerRecs.length).to.equal(1);
    expect(buyerRecs[0].totalEnergy).to.equal(30n);
    expect(buyerRecs[0].availableEnergy).to.equal(30n);
    expect(buyerRecs[0].parentRecId).to.equal(1n);
    expect(buyerRecs[0].plant).to.equal("Solar Ridge");

    expect(await contract.totalEnergyTraded()).to.equal(30n);
    expect(await contract.totalTransactions()).to.equal(1n);
  });

  it("returns known users and empty arrays safely", async function () {
    const { contract, seller, admin } = await deployFixture();

    await contract.connect(seller).mintREC(42);
    await contract.connect(admin).mintREC(11, "Wind Coast", "Tamil Nadu", "wind");

    const knownUsers = await contract.fetchKnownUsers();
    expect(knownUsers.map((value) => value.toLowerCase())).to.include.members([
      seller.address.toLowerCase(),
      admin.address.toLowerCase()
    ]);

    const listed = await contract.fetchListedRECs();
    expect(listed.length).to.equal(0);
  });
});
