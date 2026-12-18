// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title SoulboundVisitorBadge (Minimal ERC-5192 Style)
 * @notice Beginner-friendly Soulbound Token (SBT) with zero external imports.
 *         Paste directly into Remix IDE (https://remix.ethereum.org) to test!
 *
 * Key idea:
 * - Minting (from address(0)) and Burning (to address(0)) are allowed.
 * - Any wallet-to-wallet transfer ALWAYS reverts.
 */
contract SoulboundVisitorBadge {
    string public name = "Omie-404 Witness Badge";
    string public symbol = "OMIE-SBT";

    address public immutable issuer;
    uint256 public nextTokenId = 1;

    mapping(uint256 => address) private _owners;
    mapping(address => uint256) public balanceOf;

    error AlreadySoulbound();
    error NotTokenOwner();
    error NonexistentToken();
    error SoulboundTransferLocked();

    // ERC-5192 standard event & view function
    event Locked(uint256 tokenId);
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);

    constructor() {
        issuer = msg.sender;
    }

    /// @notice ERC-5192: Returns true because every token in this contract is permanently locked.
    function locked(uint256 tokenId) external view returns (bool) {
        if (_owners[tokenId] == address(0)) revert NonexistentToken();
        return true;
    }

    function ownerOf(uint256 tokenId) external view returns (address) {
        address owner = _owners[tokenId];
        if (owner == address(0)) revert NonexistentToken();
        return owner;
    }

    /// @notice Any visitor can mint 1 non-transferable Soulbound Badge to themselves.
    function mintVisitorBadge() external returns (uint256 tokenId) {
        if (balanceOf[msg.sender] > 0) revert AlreadySoulbound();

        tokenId = nextTokenId++;
        _owners[tokenId] = msg.sender;
        balanceOf[msg.sender] = 1;

        emit Transfer(address(0), msg.sender, tokenId);
        emit Locked(tokenId);
    }

    /// @notice Holders can burn (destroy) their own Soulbound Badge at any time.
    function burn(uint256 tokenId) external {
        if (_owners[tokenId] != msg.sender) revert NotTokenOwner();

        delete _owners[tokenId];
        balanceOf[msg.sender] = 0;

        emit Transfer(msg.sender, address(0), tokenId);
    }

    /// @notice Blocked! Soulbound tokens cannot be transferred or sold.
    function transferFrom(address, address, uint256) external pure {
        revert SoulboundTransferLocked();
    }

    function safeTransferFrom(address, address, uint256) external pure {
        revert SoulboundTransferLocked();
    }
}

/**
 * @title SBTGatedFractionalVault
 * @notice Demonstrates Fractional Ownership + SBT Access Gating:
 *         1. Represents 10,000 fractional shares ($OMIE) of an asset.
 *         2. When sbtGateEnabled is true, ONLY wallets holding a SoulboundVisitorBadge
 *            can receive fractional shares.
 *         3. Demonstrates a simple pull-based ETH yield distribution.
 */
contract SBTGatedFractionalVault {
    string public name = "Omie Fractional Attention";
    string public symbol = "OMIE";
    uint256 public constant TOTAL_SHARES = 10_000;

    address public immutable curator;
    SoulboundVisitorBadge public immutable sbtBadge;
    bool public sbtGateEnabled = true;

    mapping(address => uint256) public shareBalance;

    // Simple cumulative dividend tracking (avoids looping over all holders!)
    uint256 private constant PRECISION = 1e18;
    uint256 public accYieldPerShare;
    mapping(address => uint256) public rewardDebt;
    mapping(address => uint256) public pendingRewards;

    error OnlyCurator();
    error InsufficientShares();
    error RecipientMissingSBT();
    error NothingToClaim();

    event SharesTransferred(address indexed from, address indexed to, uint256 amount);
    event SBTGateToggled(bool enabled);
    event YieldDeposited(uint256 amount);
    event YieldClaimed(address indexed holder, uint256 amount);

    constructor(address sbtBadgeAddress) {
        curator = msg.sender;
        sbtBadge = SoulboundVisitorBadge(sbtBadgeAddress);
        shareBalance[msg.sender] = TOTAL_SHARES;
        emit SharesTransferred(address(0), msg.sender, TOTAL_SHARES);
    }

    function toggleSBTGate(bool enabled) external {
        if (msg.sender != curator) revert OnlyCurator();
        sbtGateEnabled = enabled;
        emit SBTGateToggled(enabled);
    }

    /// @notice Transfer fractional shares. Reverts if SBT gate is on and recipient has no SBT!
    function transferShares(address to, uint256 amount) external {
        if (shareBalance[msg.sender] < amount) revert InsufficientShares();
        if (sbtGateEnabled && sbtBadge.balanceOf(to) == 0) {
            revert RecipientMissingSBT();
        }

        _checkpoint(msg.sender);
        _checkpoint(to);

        shareBalance[msg.sender] -= amount;
        shareBalance[to] += amount;

        // Update reward debt after balance changes
        rewardDebt[msg.sender] = (shareBalance[msg.sender] * accYieldPerShare) / PRECISION;
        rewardDebt[to] = (shareBalance[to] * accYieldPerShare) / PRECISION;

        emit SharesTransferred(msg.sender, to, amount);
    }

    /// @notice Anyone can deposit ETH yield to be split pro-rata among all 10,000 shares.
    function depositYield() external payable {
        require(msg.value > 0, "Send ETH to distribute");
        accYieldPerShare += (msg.value * PRECISION) / TOTAL_SHARES;
        emit YieldDeposited(msg.value);
    }

    /// @notice Pull-payment pattern: each fractional owner claims their own share of ETH.
    function claimYield() external {
        _checkpoint(msg.sender);
        uint256 payout = pendingRewards[msg.sender];
        if (payout == 0) revert NothingToClaim();

        pendingRewards[msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: payout}("");
        require(ok, "ETH transfer failed");

        emit YieldClaimed(msg.sender, payout);
    }

    function _checkpoint(address holder) internal {
        uint256 accumulated = (shareBalance[holder] * accYieldPerShare) / PRECISION;
        if (accumulated > rewardDebt[holder]) {
            pendingRewards[holder] += (accumulated - rewardDebt[holder]);
        }
        rewardDebt[holder] = accumulated;
    }
}
