const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("AetherGridREC", function () {
  async function deployFixture() {
    const [oracle, seller, buyer] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("AetherGridREC");
    const contract = await Factory.deploy(oracle.address);
    await contract.waitForDeployment();
    return { contract, oracle, seller, buyer };
  }

  it("mints, lists, sells, and retires a REC", async function () {
    const { contract, oracle, seller, buyer } = await deployFixture();
    const submissionHash = ethers.keccak256(ethers.toUtf8Bytes("submission-1"));

    await expect(contract.connect(oracle).mintREC(seller.address, 100, "ipfs://rec-1", submissionHash))
      .to.emit(contract, "RECMinted");

    expect(await contract.balanceOf(seller.address, 1)).to.equal(100n);

    await expect(contract.connect(seller).listREC(1, ethers.parseEther("0.25")))
      .to.emit(contract, "RECListed");

    expect(await contract.balanceOf(seller.address, 1)).to.equal(0n);

    await expect(contract.connect(buyer).buyREC(1, { value: ethers.parseEther("0.25") }))
      .to.emit(contract, "RECSold");

    expect(await contract.balanceOf(buyer.address, 1)).to.equal(100n);

    await expect(contract.connect(buyer).retireREC(1))
      .to.emit(contract, "RECRetired");

    expect(await contract.balanceOf(buyer.address, 1)).to.equal(0n);
    expect(await contract.isRetired(1)).to.equal(true);
  });

  it("rejects replayed submission hashes", async function () {
    const { contract, oracle, seller } = await deployFixture();
    const submissionHash = ethers.keccak256(ethers.toUtf8Bytes("submission-duplicate"));

    await contract.connect(oracle).mintREC(seller.address, 10, "ipfs://rec-1", submissionHash);

    await expect(
      contract.connect(oracle).mintREC(seller.address, 10, "ipfs://rec-2", submissionHash)
    ).to.be.revertedWith("Submission already minted");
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
