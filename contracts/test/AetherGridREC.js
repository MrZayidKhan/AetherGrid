const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("AetherGridREC", function () {
  async function deployFixture() {
    const [admin, producer, buyer] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("AetherGridREC");
    const contract = await Factory.deploy([admin.address]);
    await contract.waitForDeployment();
    return { contract, admin, producer, buyer };
  }

  it("mints, lists, and sells with role checks", async function () {
    const { contract, admin, producer, buyer } = await deployFixture();

    await contract.connect(admin).setRole(producer.address, 1); // PRODUCER
    await contract.connect(admin).setRole(buyer.address, 2); // BUYER

    await expect(contract.connect(producer).mintREC(100, "Rajasthan, IN"))
      .to.emit(contract, "REC_Minted");

    const rec = await contract.recs(1);
    expect(rec.owner).to.equal(producer.address);
    expect(rec.listed).to.equal(false);

    await expect(contract.connect(producer).listREC(1, ethers.parseEther("0.25")))
      .to.emit(contract, "REC_Listed");

    await expect(contract.connect(buyer).buyREC(1, { value: ethers.parseEther("0.25") }))
      .to.emit(contract, "REC_Sold");

    const recAfterSale = await contract.recs(1);
    expect(recAfterSale.owner).to.equal(buyer.address);
    expect(recAfterSale.listed).to.equal(false);
  });

  it("prevents non-owner listing and wrong buyer payments", async function () {
    const { contract, admin, producer, buyer } = await deployFixture();
    await contract.connect(admin).setRole(producer.address, 1);
    await contract.connect(admin).setRole(buyer.address, 2);

    await contract.connect(producer).mintREC(50, "Gujarat, IN");
    await expect(contract.connect(buyer).listREC(1, ethers.parseEther("0.1"))).to.be.revertedWith("Producer only");

    await contract.connect(producer).listREC(1, ethers.parseEther("0.1"));
    await expect(contract.connect(buyer).buyREC(1, { value: ethers.parseEther("0.01") })).to.be.revertedWith("Incorrect payment");
  });

  it("allows buyer to relist after purchase and blocks non-owner listing", async function () {
    const { contract, oracle, seller, buyer } = await deployFixture();
    const submissionHash = ethers.keccak256(ethers.toUtf8Bytes("submission-relist"));

    await contract.connect(oracle).mintREC(seller.address, 20, "ipfs://rec-3", submissionHash);
    await contract.connect(seller).listREC(1, ethers.parseEther("0.10"));
    await contract.connect(buyer).buyREC(1, { value: ethers.parseEther("0.10") });

    expect(await contract.balanceOf(buyer.address, 1)).to.equal(20n);

    await expect(
      contract.connect(seller).listREC(1, ethers.parseEther("0.20"))
    ).to.be.revertedWith("Not token owner");

    await expect(
      contract.connect(buyer).listREC(1, ethers.parseEther("0.20"))
    ).to.emit(contract, "RECListed");
  });
});
