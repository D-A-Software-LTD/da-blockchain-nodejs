// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.28;

/**
 * @title BaseRelayRecipient
 * @dev A base contract to be inherited by any contract that wants to receive relayed transactions.
 * A subclass must use "_msgSender()" instead of "msg.sender".
 * 
 * Based on LACChain Gas Model pattern.
 */
abstract contract BaseRelayRecipient {

    /*
     * Forwarder singleton we accept calls from
     */
    address internal trustedForwarder;

    /**
     * @dev Constructor that sets the trusted forwarder address
     * @param _trustedForwarder Address of the trusted forwarder (relay hub)
     */
    constructor(address _trustedForwarder) {
        trustedForwarder = _trustedForwarder;
    }

    /**
     * @dev Returns the sender of this call.
     * When using LacchainSigner, the transaction is sent directly to the node,
     * so msg.sender is the actual sender.
     */
    function _msgSender() internal virtual returns (address) {
        return msg.sender;
    }
}
