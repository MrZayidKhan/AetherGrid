const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("AetherGridREC", function () {
  async function deployFixture() {
    const [seller, buyer] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("AetherGridREC");
    const contract = await Factory.deploy();
    await contract.waitForDeployment();
    return { contract, seller, buyer };
  }

  it("mints, lists, buys, and returns user inventory", async function () {
    const { contract, seller, buyer } = await deployFixture();

    await expect(contract.connect(seller).mintREC(100))
      .to.emit(contract, "REC_Minted");

    const sellerRecsBefore = await contract.fetchUserRECs(seller.address);
    expect(sellerRecsBefore.length).to.equal(1);
    expect(sellerRecsBefore[0].energy).to.equal(100n);

    await expect(contract.connect(seller).listREC(1, ethers.parseEther("0.25")))
      .to.emit(contract, "REC_Listed");

    const listed = await contract.fetchListedRECs();
    expect(listed.length).to.equal(1);
    expect(listed[0].isListed).to.equal(true);

    await expect(contract.connect(buyer).buyREC(1, { value: ethers.parseEther("0.25") }))
      .to.emit(contract, "REC_Sold");

    const buyerRecs = await contract.fetchUserRECs(buyer.address);
    expect(buyerRecs.length).to.equal(1);
    expect(buyerRecs[0].owner).to.equal(buyer.address);

    const sellerRecsAfter = await contract.fetchUserRECs(seller.address);
    expect(sellerRecsAfter.length).to.equal(0);

    const listedAfter = await contract.fetchListedRECs();
    expect(listedAfter.length).to.equal(0);
  });

  it("returns empty arrays when a user owns no RECs or no REC is listed", async function () {
    const { contract, seller } = await deployFixture();

    const userRecs = await contract.fetchUserRECs(seller.address);
    const listed = await contract.fetchListedRECs();

    expect(userRecs.length).to.equal(0);
    expect(listed.length).to.equal(0);
  });
});
