package cn.cuc.edu.class11.entity;

import javax.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "user_role_relationship")
@NoArgsConstructor
@AllArgsConstructor
public class UserRoleRelationship {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(name = "user_id", nullable = false)
    private String userId;
    
    @Column(name = "role_name", nullable = false)
    private String roleName;
    
    @Column(name = "affinity", nullable = false)
    private Double affinity = 0.0; // 好感度，范围-10到10
    
    @Column(name = "last_interaction_time")
    private LocalDateTime lastInteractionTime;
    
    @Column(name = "neutral_message_bonus_today")
    private Integer neutralMessageBonusToday = 0; // 当日中性消息奖励次数
    
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    
    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        lastInteractionTime = LocalDateTime.now();
    }
    
    @PreUpdate
    protected void onUpdate() {
        lastInteractionTime = LocalDateTime.now();
    }
}