package cn.cuc.edu.class11.service;

import cn.cuc.edu.class11.entity.UserRoleRelationship;
import cn.cuc.edu.class11.repository.UserRoleRelationshipRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class UserRoleRelationshipService {
    
    private final UserRoleRelationshipRepository relationshipRepository;
    
    /**
     * 获取或创建用户与角色的关系记录
     */
    public UserRoleRelationship getOrCreateRelationship(String userId, String roleName) {
        Optional<UserRoleRelationship> existing = relationshipRepository.findByUserIdAndRoleName(userId, roleName);
        if (existing.isPresent()) {
            return existing.get();
        }
        
        // 创建新的关系记录，好感度初始为0
        UserRoleRelationship newRelationship = new UserRoleRelationship();
        newRelationship.setUserId(userId);
        newRelationship.setRoleName(roleName);
        newRelationship.setAffinity(0.0); // 初始好感度为0
        return relationshipRepository.save(newRelationship);
    }
    
    /**
     * 更新好感度
     */
    public void updateAffinity(String userId, String roleName, double delta) {
        UserRoleRelationship relationship = getOrCreateRelationship(userId, roleName);
        
        // 应用时间衰减（连续48小时未对话，好感度-1/天）
        applyTimeDecay(relationship);
        
        // 更新好感度，限制范围在[-10, 10]之间
        double newAffinity = Math.max(-10.0, Math.min(10.0, relationship.getAffinity() + delta));
        relationship.setAffinity(newAffinity);
        
        relationshipRepository.save(relationship);
    }
    
    /**
     * 处理中性消息的好感度增加（每日上限+2）
     */
    public boolean addNeutralMessageBonus(String userId, String roleName) {
        UserRoleRelationship relationship = getOrCreateRelationship(userId, roleName);
        
        // 检查是否超过当日上限（最多+2）
        if (relationship.getNeutralMessageBonusToday() >= 10) { // 实际上0.2*10=2，达到每日上限
            return false; // 已达到当日上限
        }
        
        // 更新中性消息计数
        relationship.setNeutralMessageBonusToday(relationship.getNeutralMessageBonusToday() + 1);
        // 增加0.2好感度
        double newAffinity = Math.max(-10.0, Math.min(10.0, relationship.getAffinity() + 0.2));
        relationship.setAffinity(newAffinity);
        
        relationshipRepository.save(relationship);
        return true;
    }
    
    /**
     * 应用时间衰减效果
     */
    private void applyTimeDecay(UserRoleRelationship relationship) {
        if (relationship.getLastInteractionTime() == null) {
            return;
        }
        
        LocalDateTime now = LocalDateTime.now();
        long hoursSinceLastInteraction = ChronoUnit.HOURS.between(relationship.getLastInteractionTime(), now);
        
        // 如果超过48小时未对话，每超过一天减少1点好感度
        if (hoursSinceLastInteraction > 48) {
            long daysOfDecay = (hoursSinceLastInteraction - 48) / 24;
            if (daysOfDecay > 0) {
                double decayAmount = Math.min(daysOfDecay, Math.abs(relationship.getAffinity() + 10)); // 不低于-10
                double newAffinity = relationship.getAffinity() - decayAmount;
                relationship.setAffinity(Math.max(-10.0, newAffinity));
                
                // 重置当日中性消息计数
                relationship.setNeutralMessageBonusToday(0);
            }
        }
        
        // 如果新的一天开始，重置当日中性消息计数
        LocalDate lastInteractionDate = relationship.getLastInteractionTime().toLocalDate();
        LocalDate currentDate = now.toLocalDate();
        if (!lastInteractionDate.equals(currentDate)) {
            relationship.setNeutralMessageBonusToday(0);
        }
    }
    
    /**
     * 获取当前好感度
     */
    public double getAffinity(String userId, String roleName) {
        UserRoleRelationship relationship = getOrCreateRelationship(userId, roleName);
        applyTimeDecay(relationship); // 在获取好感度时也应用时间衰减
        relationshipRepository.save(relationship); // 保存可能的时间衰减后的结果
        return relationship.getAffinity();
    }
}